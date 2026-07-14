import { Injectable } from '@nestjs/common';
import { UserRepository } from '../../user/infrastructure/repositories/user.repository';
import { BoardAssigneeAddedEventPayload } from '../domain/job-portal-notification-event.contracts';
import { JobPortalNotificationEventType } from '../domain/job-portal-notification-event-type.enum';
import { EventQueueEntity } from '../infrastructure/entities/event-queue.entity';
import { NotificationQueueRepository } from '../infrastructure/repositories/notification-queue.repository';
import { NotificationTemplateRepository } from '../infrastructure/repositories/notification-template.repository';
import { JobPortalEventHandler } from './job-portal-event-handler.interface';
import { JobPortalEventNotificationBaseService } from './job-portal-event-notification-base.service';

@Injectable()
export class BoardAssigneeAddedNotificationService
  extends JobPortalEventNotificationBaseService
  implements JobPortalEventHandler
{
  readonly supportedType = JobPortalNotificationEventType.BOARD_ASSIGNEE_ADDED;

  constructor(
    templateRepository: NotificationTemplateRepository,
    notificationQueueRepository: NotificationQueueRepository,
    userRepository: UserRepository,
  ) {
    super(templateRepository, notificationQueueRepository, userRepository);
  }

  async process(event: EventQueueEntity): Promise<void> {
    await this.createQueueRecords(
      event,
      event.data as unknown as Record<string, unknown>,
    );
  }

  protected async getRecipients(payload: Record<string, unknown>) {
    const typedPayload = payload as unknown as BoardAssigneeAddedEventPayload;
    const users = await this.userRepository.findActiveByIds(
      typedPayload.addedUserIds,
    );
    if (users.length !== typedPayload.addedUserIds.length) {
      throw new Error('One or more board assignees were not found');
    }

    return users.map((user) => ({
      userId: user.id,
      contact: user.workEmail,
    }));
  }
}
