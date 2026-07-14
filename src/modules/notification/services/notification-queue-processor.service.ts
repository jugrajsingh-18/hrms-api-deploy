import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel } from '../domain/notification-channel.enum';
import { NotificationQueueRepository } from '../infrastructure/repositories/notification-queue.repository';
import { MicrosoftTeamsNotificationService } from './microsoft-teams-notification.service';

@Injectable()
export class NotificationQueueProcessorService {
  private readonly logger = new Logger(NotificationQueueProcessorService.name);
  private readonly maxRetry: number;
  private readonly batchSize: number;

  constructor(
    private readonly notificationQueueRepository: NotificationQueueRepository,
    private readonly microsoftTeamsNotificationService: MicrosoftTeamsNotificationService,
    configService: ConfigService,
  ) {
    this.maxRetry = Number(
      configService.get('NOTIFICATION_QUEUE_MAX_RETRY', '3'),
    );
    this.batchSize = Number(
      configService.get('NOTIFICATION_QUEUE_BATCH_SIZE', '20'),
    );
  }

  async processPendingNotifications(): Promise<void> {
    const notifications =
      await this.notificationQueueRepository.claimPendingBatch(
        this.batchSize,
        this.maxRetry,
      );
    if (!notifications.length) {
      return;
    }

    for (const notification of notifications) {
      try {
        if (!notification.id || !notification.channel || !notification.type) {
          const malformedRow = JSON.stringify(notification);
          this.logger.error(
            `Skipping malformed notification_queue row ${malformedRow}`,
          );

          if (notification.id) {
            await this.notificationQueueRepository.markFailure(
              notification.id,
              this.maxRetry,
              { message: 'Malformed notification_queue row' },
              this.maxRetry,
            );
          }

          continue;
        }

        this.logger.log(
          `Processing notification_queue id="${notification.id}" channel="${notification.channel}" type="${notification.type}"`,
        );

        if (notification.channel === NotificationChannel.IN_APP) {
          await this.notificationQueueRepository.markSuccess(notification.id);
        } else if (notification.channel === NotificationChannel.TEAMS) {
          await this.microsoftTeamsNotificationService.send(notification);
          await this.notificationQueueRepository.markSuccess(notification.id);
        } else {
          throw new Error(`Unsupported notification channel ${notification.channel}`);
        }

        this.logger.log(
          `Processed notification_queue id="${notification.id}" channel="${notification.channel}" successfully`,
        );
      } catch (error) {
        const retry = (notification.retry ?? 0) + 1;
        const failure =
          error instanceof Error
            ? { message: error.message }
            : { message: 'Unknown notification processing failure' };
        await this.notificationQueueRepository.markFailure(
          notification.id,
          retry,
          failure,
          this.maxRetry,
        );
        this.logger.error(
          `Failed processing notification_queue id="${notification.id}" retry=${retry}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }
}
