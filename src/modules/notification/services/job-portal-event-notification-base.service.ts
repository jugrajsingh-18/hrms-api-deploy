import { Injectable, Logger } from '@nestjs/common';
import { UserRepository } from '../../user/infrastructure/repositories/user.repository';
import { JobPortalNotificationEventType } from '../domain/job-portal-notification-event-type.enum';
import { NotificationChannel } from '../domain/notification-channel.enum';
import { QueueStatus } from '../domain/queue-status.enum';
import { EventQueueEntity } from '../infrastructure/entities/event-queue.entity';
import { NotificationQueueEntity } from '../infrastructure/entities/notification-queue.entity';
import { NotificationQueueRepository } from '../infrastructure/repositories/notification-queue.repository';
import { NotificationTemplateRepository } from '../infrastructure/repositories/notification-template.repository';
import { renderTemplate } from '../utils/template-renderer.util';

type RecipientDescriptor = {
  userId: string;
  contact?: string | null;
};

@Injectable()
export abstract class JobPortalEventNotificationBaseService {
  protected readonly logger = new Logger(this.constructor.name);

  constructor(
    protected readonly templateRepository: NotificationTemplateRepository,
    protected readonly notificationQueueRepository: NotificationQueueRepository,
    protected readonly userRepository: UserRepository,
  ) {}

  protected abstract getRecipients(
    payload: Record<string, unknown>,
  ): Promise<RecipientDescriptor[]>;

  protected async createQueueRecords(
    event: EventQueueEntity,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const inAppTemplate = await this.templateRepository.findActiveByTypeAndChannel({
      type: event.type,
      channel: NotificationChannel.IN_APP,
    });
    const teamsTemplate = await this.templateRepository.findActiveByTypeAndChannel({
      type: event.type,
      channel: NotificationChannel.TEAMS,
    });

    if (this.requiresBothChannelTemplates(event.type)) {
      if (!inAppTemplate || !teamsTemplate) {
        throw new Error(`Active templates are missing for event type ${event.type}`);
      }
    } else if (!inAppTemplate && !teamsTemplate) {
      this.logger.log(
        `Skipping notification queue creation for ${event.type} because no active templates are configured`,
      );
      return;
    }

    const recipients = await this.getRecipients(payload);
    if (!recipients.length) {
      throw new Error(`No recipients resolved for ${event.type}`);
    }

    const templateRows = [
      inAppTemplate
        ? {
            channel: NotificationChannel.IN_APP,
            templateSubject: inAppTemplate.subject,
            templateBody: inAppTemplate.bodyHtml,
          }
        : null,
      teamsTemplate
        ? {
            channel: NotificationChannel.TEAMS,
            templateSubject: teamsTemplate.subject,
            templateBody: teamsTemplate.bodyHtml,
          }
        : null,
    ].filter(
      (
        row,
      ): row is {
        channel: NotificationChannel;
        templateSubject: string;
        templateBody: string;
      } => row !== null,
    );

    if (!templateRows.length) {
      throw new Error(`Active templates are missing for event type ${event.type}`);
    }

    const queueRows: Array<Partial<NotificationQueueEntity>> = [];
    for (const recipient of recipients) {
      const commonRows: Array<{
        channel: NotificationChannel;
        templateSubject: string;
        templateBody: string;
        contact?: string | null;
        status: QueueStatus;
        failure?: Record<string, unknown> | null;
      }> = templateRows.map((templateRow) =>
        templateRow.channel === NotificationChannel.TEAMS
          ? {
              ...templateRow,
              contact: recipient.contact,
              status: recipient.contact ? QueueStatus.PENDING : QueueStatus.FAILED,
              failure: recipient.contact
                ? null
                : {
                    message: 'Recipient work email is missing for Teams delivery',
                  },
            }
          : {
              ...templateRow,
              status: QueueStatus.PENDING,
            },
      );

      for (const row of commonRows) {
        const existing =
          await this.notificationQueueRepository.findByEventRecipientChannelType({
            eventId: event.id,
            recipientUserId: recipient.userId,
            channel: row.channel,
            type: event.type,
          });

        if (existing) {
          continue;
        }

        queueRows.push({
          eventId: event.id,
          recipientUserId: recipient.userId,
          channel: row.channel,
          type: event.type,
          isSent: false,
          isImmediate: event.sendImmediate,
          subject: renderTemplate(row.templateSubject, payload),
          body: renderTemplate(row.templateBody, payload),
          contact: row.contact ?? null,
          linkUrl:
            typeof payload.linkUrl === 'string' ? payload.linkUrl : null,
          status: row.status,
          retry: row.status === QueueStatus.FAILED ? 1 : 0,
          failure: row.failure ?? null,
          createdBy: event.createdBy ?? null,
          updatedBy: event.updatedBy ?? null,
        });
      }
    }

    await this.notificationQueueRepository.createMany(queueRows);
  }

  private requiresBothChannelTemplates(eventType: string): boolean {
    return eventType === JobPortalNotificationEventType.CANDIDATE_ASSIGNED;
  }
}
