import { Injectable, Logger } from '@nestjs/common';
import { JobPortalEventPayloadMap } from '../domain/job-portal-notification-event.contracts';
import { JobPortalNotificationEventType } from '../domain/job-portal-notification-event-type.enum';
import { QueueStatus } from '../domain/queue-status.enum';
import { EventQueueRepository } from '../infrastructure/repositories/event-queue.repository';
import { validateJobPortalEventPayload } from '../utils/job-portal-event-validator.util';

@Injectable()
export class NotificationEventService {
  private readonly logger = new Logger(NotificationEventService.name);

  constructor(private readonly eventQueueRepository: EventQueueRepository) {}

  async enqueueJobPortalEvent<T extends JobPortalNotificationEventType>(
    type: T,
    data: JobPortalEventPayloadMap[T],
    createdBy?: string,
  ): Promise<void> {
    validateJobPortalEventPayload(type, data);

    await this.eventQueueRepository.create({
      type,
      data: data as Record<string, unknown>,
      isHandled: false,
      isProcessing: false,
      sendImmediate: false,
      retry: 0,
      failure: null,
      status: QueueStatus.PENDING,
      sentAudience: null,
      createdBy: createdBy ?? null,
      updatedBy: createdBy ?? null,
    });

    this.logger.log(`Queued business event type="${type}" actorId="${createdBy ?? 'system'}"`);
  }
}
