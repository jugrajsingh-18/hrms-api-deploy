import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, SelectQueryBuilder } from 'typeorm';
import { NotificationChannel } from '../../domain/notification-channel.enum';
import { QueueStatus } from '../../domain/queue-status.enum';
import { ListNotificationsQueryDto } from '../../dto/list-notifications-query.dto';
import { NotificationQueueEntity } from '../entities/notification-queue.entity';

type RawNotificationQueueRow = {
  id: string;
  eventId: string;
  recipientUserId: string;
  channel: string;
  type: string;
  isSent: boolean;
  isImmediate: boolean;
  isRead: boolean;
  body: string;
  retry: number;
  status: string;
  subject: string;
  contact?: string | null;
  linkUrl?: string | null;
  failure?: Record<string, unknown> | null;
  readAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string | null;
  updatedBy?: string | null;
};

@Injectable()
export class NotificationQueueRepository {
  private readonly logger = new Logger(NotificationQueueRepository.name);

  constructor(
    @InjectRepository(NotificationQueueEntity)
    private readonly repository: Repository<NotificationQueueEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async createMany(
    entities: Array<Partial<NotificationQueueEntity>>,
  ): Promise<NotificationQueueEntity[]> {
    if (!entities.length) {
      return [];
    }

    return this.dataSource.transaction(async (manager) => {
      const rows = entities.map((entity) =>
        manager.getRepository(NotificationQueueEntity).create(entity),
      );
      return manager.getRepository(NotificationQueueEntity).save(rows);
    });
  }

  async claimPendingBatch(
    limit: number,
    maxRetry: number,
  ): Promise<NotificationQueueEntity[]> {
    return this.dataSource.transaction(async (manager) => {
      const rawResult = await manager.query(
        `
          WITH candidates AS (
            SELECT id
            FROM notification_queue
            WHERE status = $1
              AND is_sent = false
              AND retry < $2
            ORDER BY created_at ASC
            FOR UPDATE SKIP LOCKED
            LIMIT $3
          )
          UPDATE notification_queue AS notification
          SET status = $4,
              updated_at = now()
          FROM candidates
          WHERE notification.id = candidates.id
          RETURNING
            notification.id AS "id",
            notification.event_id AS "eventId",
            notification.recipient_user_id AS "recipientUserId",
            notification.channel AS "channel",
            notification.type AS "type",
            notification.is_sent AS "isSent",
            notification.is_immediate AS "isImmediate",
            notification.is_read AS "isRead",
            notification.body AS "body",
            notification.retry AS "retry",
            notification.status AS "status",
            notification.subject AS "subject",
            notification.contact AS "contact",
            notification.link_url AS "linkUrl",
            notification.failure AS "failure",
            notification.read_at AS "readAt",
            notification.created_at AS "createdAt",
            notification.updated_at AS "updatedAt",
            notification.created_by AS "createdBy",
            notification.updated_by AS "updatedBy"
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
        const isValid = Boolean(row?.id && row?.channel && row?.type);
        if (!isValid) {
          this.logger.error(
            `Skipping invalid notification_queue row from claimPendingBatch: ${JSON.stringify(row)}`,
          );
        }
        return isValid;
      });

      return validRows.map((row) => this.repository.create(this.toEntityShape(row)));
    });
  }

  async markSuccess(id: string, markSent = true): Promise<void> {
    await this.repository.update(id, {
      isSent: markSent,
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
      retry,
      failure: failure as never,
      status: hasRetriesRemaining ? QueueStatus.PENDING : QueueStatus.FAILED,
      updatedAt: new Date(),
    });
  }

  async findByEventRecipientChannelType(options: {
    eventId: string;
    recipientUserId: string;
    channel: NotificationChannel;
    type: string;
  }): Promise<NotificationQueueEntity | null> {
    return this.repository.findOne({ where: options });
  }

  async findInAppByRecipientUserId(
    recipientUserId: string,
  ): Promise<NotificationQueueEntity[]> {
    return this.repository.find({
      where: {
        recipientUserId,
        channel: NotificationChannel.IN_APP,
        status: QueueStatus.SUCCESS,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findInAppByRecipientUserIdPaginated(
    recipientUserId: string,
    query: ListNotificationsQueryDto,
  ): Promise<{ items: NotificationQueueEntity[]; total: number }> {
    const queryBuilder = this.repository.createQueryBuilder('notification');

    this.applyInAppNotificationFilters(queryBuilder, recipientUserId, query);

    const [items, total] = await queryBuilder
      .orderBy('notification.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return { items, total };
  }

  async countUnreadInAppByRecipientUserId(recipientUserId: string): Promise<number> {
    return this.repository.count({
      where: {
        recipientUserId,
        channel: NotificationChannel.IN_APP,
        status: QueueStatus.SUCCESS,
        isRead: false,
      },
    });
  }

  async findInAppById(id: string): Promise<NotificationQueueEntity | null> {
    return this.repository.findOne({
      where: {
        id,
        channel: NotificationChannel.IN_APP,
        status: QueueStatus.SUCCESS,
      },
    });
  }

  async markRead(id: string, actorId?: string | null): Promise<void> {
    await this.repository.update(id, {
      isRead: true,
      readAt: new Date(),
      updatedAt: new Date(),
      updatedBy: actorId ?? null,
    });
  }

  async markUnread(id: string, actorId?: string | null): Promise<void> {
    await this.repository.update(id, {
      isRead: false,
      readAt: null,
      updatedAt: new Date(),
      updatedBy: actorId ?? null,
    });
  }

  async markAllReadForRecipientUserId(
    recipientUserId: string,
    actorId?: string | null,
  ): Promise<number> {
    const result = await this.repository.update(
      {
        recipientUserId,
        channel: NotificationChannel.IN_APP,
        status: QueueStatus.SUCCESS,
        isRead: false,
      },
      {
        isRead: true,
        readAt: new Date(),
        updatedAt: new Date(),
        updatedBy: actorId ?? null,
      },
    );

    return result.affected ?? 0;
  }

  private toEntityShape(
    row: RawNotificationQueueRow,
  ): Partial<NotificationQueueEntity> {
    return {
      id: row.id,
      eventId: row.eventId,
      recipientUserId: row.recipientUserId,
      channel: row.channel,
      type: row.type,
      isSent: row.isSent,
      isImmediate: row.isImmediate,
      isRead: row.isRead,
      body: row.body,
      retry: row.retry,
      status: row.status,
      subject: row.subject,
      contact: row.contact ?? null,
      linkUrl: row.linkUrl ?? null,
      failure: row.failure ?? null,
      readAt: row.readAt ? new Date(row.readAt) : null,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      createdBy: row.createdBy ?? null,
      updatedBy: row.updatedBy ?? null,
    };
  }

  private extractRows(rawResult: unknown): RawNotificationQueueRow[] {
    if (!Array.isArray(rawResult)) {
      return [];
    }

    if (
      rawResult.length === 2 &&
      Array.isArray(rawResult[0]) &&
      typeof rawResult[1] === 'number'
    ) {
      return rawResult[0] as RawNotificationQueueRow[];
    }

    return rawResult.filter(
      (item): item is RawNotificationQueueRow =>
        typeof item === 'object' &&
        item !== null &&
        !Array.isArray(item),
    );
  }

  private applyInAppNotificationFilters(
    queryBuilder: SelectQueryBuilder<NotificationQueueEntity>,
    recipientUserId: string,
    query: ListNotificationsQueryDto,
  ): void {
    queryBuilder
      .where('notification.recipientUserId = :recipientUserId', {
        recipientUserId,
      })
      .andWhere('notification.channel = :channel', {
        channel: NotificationChannel.IN_APP,
      })
      .andWhere('notification.status = :status', {
        status: QueueStatus.SUCCESS,
      });

    if (typeof query.isRead === 'boolean') {
      queryBuilder.andWhere('notification.isRead = :isRead', {
        isRead: query.isRead,
      });
    }

    if (query.type) {
      queryBuilder.andWhere('notification.type = :type', {
        type: query.type,
      });
    }

    if (query.fromDate) {
      queryBuilder.andWhere('notification.createdAt >= :fromDate', {
        fromDate: new Date(query.fromDate),
      });
    }

    if (query.toDate) {
      queryBuilder.andWhere('notification.createdAt <= :toDate', {
        toDate: new Date(query.toDate),
      });
    }
  }
}
