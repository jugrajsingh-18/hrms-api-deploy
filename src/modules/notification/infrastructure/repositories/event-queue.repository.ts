import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { QueueStatus } from '../../domain/queue-status.enum';
import { EventQueueEntity } from '../entities/event-queue.entity';

type RawEventQueueRow = {
  id: string;
  type: string;
  data: Record<string, unknown>;
  isHandled: boolean;
  isProcessing: boolean;
  sendImmediate: boolean;
  retry: number;
  failure?: Record<string, unknown> | null;
  status: string;
  sentAudience?: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string | null;
  updatedBy?: string | null;
};

@Injectable()
export class EventQueueRepository {
  private readonly logger = new Logger(EventQueueRepository.name);

  constructor(
    @InjectRepository(EventQueueEntity)
    private readonly repository: Repository<EventQueueEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async create(entity: Partial<EventQueueEntity>): Promise<EventQueueEntity> {
    return this.repository.save(this.repository.create(entity));
  }

  async findById(id: string): Promise<EventQueueEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async claimPendingBatch(
    limit: number,
    maxRetry: number,
  ): Promise<EventQueueEntity[]> {
    return this.dataSource.transaction(async (manager) => {
      const rawResult = await manager.query(
        `
          WITH candidates AS (
            SELECT id
            FROM event_queue
            WHERE status = $1
              AND is_handled = false
              AND is_processing = false
              AND retry < $2
            ORDER BY created_at ASC
            FOR UPDATE SKIP LOCKED
            LIMIT $3
          )
          UPDATE event_queue AS event
          SET is_processing = true,
              status = $4,
              updated_at = now()
          FROM candidates
          WHERE event.id = candidates.id
          RETURNING
            event.id AS "id",
            event.type AS "type",
            event.data AS "data",
            event.is_handled AS "isHandled",
            event.is_processing AS "isProcessing",
            event.send_immediate AS "sendImmediate",
            event.retry AS "retry",
            event.failure AS "failure",
            event.status AS "status",
            event.sent_audience AS "sentAudience",
            event.created_at AS "createdAt",
            event.updated_at AS "updatedAt",
            event.created_by AS "createdBy",
            event.updated_by AS "updatedBy"
        `,
        [
          QueueStatus.PENDING,
          maxRetry,
          limit,
          QueueStatus.PROCESSING,
        ],
      );
      const rows = this.extractRows(rawResult);

      const validRows = rows.filter((row) => {
        const isValid = Boolean(row?.id && row?.type);
        if (!isValid) {
          this.logger.error(
            `Skipping invalid event_queue row from claimPendingBatch: ${JSON.stringify(row)}`,
          );
        }
        return isValid;
      });

      return validRows.map((row) => this.repository.create(this.toEntityShape(row)));
    });
  }

  async markSuccess(id: string): Promise<void> {
    await this.repository.update(id, {
      isHandled: true,
      isProcessing: false,
      status: QueueStatus.SUCCESS,
      failure: null,
      updatedAt: new Date(),
    });
  }

  async markFailure(
    id: string,
    retry: number,
    failure: Record<string, unknown>,
    maxRetry: number,
  ): Promise<void> {
    const hasRetriesRemaining = retry < maxRetry;
    await this.repository.update(id, {
      isHandled: !hasRetriesRemaining,
      isProcessing: false,
      retry,
      failure: failure as never,
      status: hasRetriesRemaining ? QueueStatus.PENDING : QueueStatus.FAILED,
      updatedAt: new Date(),
    });
  }

  private toEntityShape(row: RawEventQueueRow): Partial<EventQueueEntity> {
    return {
      id: row.id,
      type: row.type,
      data: row.data,
      isHandled: row.isHandled,
      isProcessing: row.isProcessing,
      sendImmediate: row.sendImmediate,
      retry: row.retry,
      failure: row.failure ?? null,
      status: row.status,
      sentAudience: row.sentAudience ?? null,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      createdBy: row.createdBy ?? null,
      updatedBy: row.updatedBy ?? null,
    };
  }

  private extractRows(rawResult: unknown): RawEventQueueRow[] {
    if (!Array.isArray(rawResult)) {
      return [];
    }

    if (
      rawResult.length === 2 &&
      Array.isArray(rawResult[0]) &&
      typeof rawResult[1] === 'number'
    ) {
      return rawResult[0] as RawEventQueueRow[];
    }

    return rawResult.filter(
      (item): item is RawEventQueueRow =>
        typeof item === 'object' &&
        item !== null &&
        !Array.isArray(item),
    );
  }
}
