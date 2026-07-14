import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventQueueRepository } from '../infrastructure/repositories/event-queue.repository';
import { BoardAssigneeAddedNotificationService } from './board-assignee-added-notification.service';
import { CandidateAssignedNotificationService } from './candidate-assigned-notification.service';
import { CandidateStageUpdatedNotificationService } from './candidate-stage-updated-notification.service';
import { CommentMentionedNotificationService } from './comment-mentioned-notification.service';
import { JobPortalEventHandler } from './job-portal-event-handler.interface';
import { LeaveBalanceUpdatedNotificationService } from './leave-balance-updated-notification.service';
import { SecureAccessGrantedNotificationService } from './secure-access-granted-notification.service';

@Injectable()
export class EventQueueProcessorService {
  private readonly logger = new Logger(EventQueueProcessorService.name);
  private readonly maxRetry: number;
  private readonly batchSize: number;
  private readonly handlersByType: Map<string, JobPortalEventHandler>;

  constructor(
    private readonly eventQueueRepository: EventQueueRepository,
    configService: ConfigService,
    candidateAssignedNotificationService: CandidateAssignedNotificationService,
    commentMentionedNotificationService: CommentMentionedNotificationService,
    secureAccessGrantedNotificationService: SecureAccessGrantedNotificationService,
    candidateStageUpdatedNotificationService: CandidateStageUpdatedNotificationService,
    boardAssigneeAddedNotificationService: BoardAssigneeAddedNotificationService,
    leaveBalanceUpdatedNotificationService: LeaveBalanceUpdatedNotificationService,
  ) {
    this.maxRetry = Number(configService.get('EVENT_QUEUE_MAX_RETRY', '3'));
    this.batchSize = Number(configService.get('EVENT_QUEUE_BATCH_SIZE', '20'));
    const handlers = [
      candidateAssignedNotificationService,
      commentMentionedNotificationService,
      secureAccessGrantedNotificationService,
      candidateStageUpdatedNotificationService,
      boardAssigneeAddedNotificationService,
      leaveBalanceUpdatedNotificationService,
    ];
    this.handlersByType = new Map(
      handlers.map((handler) => [handler.supportedType, handler]),
    );
  }

  async processPendingEvents(): Promise<void> {
    const events = await this.eventQueueRepository.claimPendingBatch(
      this.batchSize,
      this.maxRetry,
    );
    if (!events.length) {
      return;
    }

    for (const event of events) {
      try {
        if (!event.id || !event.type) {
          const malformedRow = JSON.stringify(event);
          this.logger.error(
            `Skipping malformed event_queue row ${malformedRow}`,
          );

          if (event.id) {
            await this.eventQueueRepository.markFailure(
              event.id,
              this.maxRetry,
              { message: 'Malformed event_queue row' },
              this.maxRetry,
            );
          }

          continue;
        }

        this.logger.log(`Processing event_queue id="${event.id}" type="${event.type}"`);
        const handler = this.handlersByType.get(event.type);
        if (!handler) {
          throw new Error(`No notification handler registered for ${event.type}`);
        }

        await handler.process(event);
        await this.eventQueueRepository.markSuccess(event.id);
        this.logger.log(`Processed event_queue id="${event.id}" type="${event.type}" successfully`);
      } catch (error) {
        const retry = (event.retry ?? 0) + 1;
        const failure = this.toFailureObject(error);
        await this.eventQueueRepository.markFailure(
          event.id,
          retry,
          failure,
          this.maxRetry,
        );
        this.logger.error(
          `Failed processing event_queue id="${event.id}" type="${event.type}" retry=${retry}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }

  private toFailureObject(error: unknown): Record<string, unknown> {
    if (error instanceof Error) {
      return { message: error.message };
    }

    return { message: 'Unknown processing failure' };
  }
}
