import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  EventQueueFailureDetail,
  EventQueueStatus,
  EventQueueType,
} from '../../domain/event-queue.domain';
import { EventQueueEntity } from '../entities/event-queue.entity';

export type CreateEventQueueRunInput = {
  eventType: EventQueueType | string;
  idempotencyKey: string;
  payload?: Record<string, unknown>;
  createdBy?: string;
};

export type UpdateEventQueueProgressInput = {
  processedCount: number;
  skippedCount: number;
  failedCount: number;
  failureDetails?: EventQueueFailureDetail[];
};

@Injectable()
export class EventQueueRepository {
  constructor(
    @InjectRepository(EventQueueEntity)
    private readonly repository: Repository<EventQueueEntity>,
  ) {}

  async findByIdempotencyKey(
    idempotencyKey: string,
  ): Promise<EventQueueEntity | null> {
    return this.repository.findOne({ where: { idempotencyKey } });
  }

  async findRunningForPolicy(
    leavePolicyId: string,
    eventType: EventQueueType = EventQueueType.YEARLY_LEAVE_BALANCE_ALLOCATION,
  ): Promise<EventQueueEntity | null> {
    const rows = await this.repository.manager.query<Array<{ id: string }>>(
      `SELECT id
       FROM leave_allocation_runs
       WHERE event_type = $1
         AND status = $2
         AND payload->>'leavePolicyId' = $3
       LIMIT 1`,
      [eventType, EventQueueStatus.RUNNING, leavePolicyId],
    );

    const id = rows[0]?.id;
    if (!id) {
      return null;
    }

    return this.repository.findOne({ where: { id } });
  }

  async createRun(input: CreateEventQueueRunInput): Promise<EventQueueEntity> {
    const entity = this.repository.create({
      eventType: input.eventType,
      status: EventQueueStatus.PENDING,
      idempotencyKey: input.idempotencyKey,
      payload: input.payload,
      createdBy: input.createdBy,
      processedCount: 0,
      skippedCount: 0,
      failedCount: 0,
    });

    return this.repository.save(entity);
  }

  async markRunning(id: string): Promise<void> {
    await this.repository.update(id, {
      status: EventQueueStatus.RUNNING,
      startedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async updateProgress(
    id: string,
    progress: UpdateEventQueueProgressInput,
  ): Promise<void> {
    await this.repository.update(id, {
      processedCount: progress.processedCount,
      skippedCount: progress.skippedCount,
      failedCount: progress.failedCount,
      failureDetails: progress.failureDetails,
      updatedAt: new Date(),
    });
  }

  async completeRun(
    id: string,
    status: EventQueueStatus,
    progress: UpdateEventQueueProgressInput,
  ): Promise<void> {
    await this.repository.update(id, {
      status,
      processedCount: progress.processedCount,
      skippedCount: progress.skippedCount,
      failedCount: progress.failedCount,
      failureDetails: progress.failureDetails,
      completedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async tryAcquireAdvisoryLock(lockKey: string): Promise<boolean> {
    const result = await this.repository.manager.query<
      Array<{ acquired: boolean }>
    >('SELECT pg_try_advisory_lock(hashtext($1)) AS acquired', [lockKey]);

    return result[0]?.acquired ?? false;
  }

  async releaseAdvisoryLock(lockKey: string): Promise<void> {
    await this.repository.manager.query(
      'SELECT pg_advisory_unlock(hashtext($1))',
      [lockKey],
    );
  }
}
