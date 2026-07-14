import { Injectable, Logger } from '@nestjs/common';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { handleModuleError } from '../../../common/utils/handle-module-error.util';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { ListNotificationsQueryDto } from '../dto/list-notifications-query.dto';
import { NotificationListResponseDto } from '../dto/notification-list-response.dto';
import { NotificationMarkAllReadResponseDto } from '../dto/notification-mark-all-read-response.dto';
import { NotificationMarkResponseDto } from '../dto/notification-mark-response.dto';
import { NotificationResponseDto } from '../dto/notification-response.dto';
import { NotificationQueueEntity } from '../infrastructure/entities/notification-queue.entity';
import { NotificationQueueRepository } from '../infrastructure/repositories/notification-queue.repository';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly notificationQueueRepository: NotificationQueueRepository,
  ) {}

  async findByUserId(
    userId: string,
    query: ListNotificationsQueryDto,
    actor: AuthenticatedUser,
  ): Promise<NotificationListResponseDto> {
    try {
      this.ensureCanAccessUserNotifications(userId, actor);
      const { items, total } =
        await this.notificationQueueRepository.findInAppByRecipientUserIdPaginated(
          userId,
          query,
        );
      const unreadCount =
        await this.notificationQueueRepository.countUnreadInAppByRecipientUserId(
          userId,
        );

      return {
        items: items.map((notification) => this.toResponseDto(notification)),
        unreadCount,
        page: query.page,
        limit: query.limit,
        total,
      };
    } catch (error) {
      handleModuleError(error, this.logger, 'List notifications');
    }
  }

  async markRead(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<NotificationMarkResponseDto> {
    try {
      await this.getAccessibleNotification(id, actor);
      await this.notificationQueueRepository.markRead(id, actor.id);

      return {
        id,
        isRead: true,
        readAt: new Date(),
      };
    } catch (error) {
      handleModuleError(error, this.logger, 'Mark notification read');
    }
  }

  async markUnread(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<NotificationMarkResponseDto> {
    try {
      await this.getAccessibleNotification(id, actor);
      await this.notificationQueueRepository.markUnread(id, actor.id);

      return {
        id,
        isRead: false,
        readAt: null,
      };
    } catch (error) {
      handleModuleError(error, this.logger, 'Mark notification unread');
    }
  }

  async markAllRead(
    userId: string,
    actor: AuthenticatedUser,
  ): Promise<NotificationMarkAllReadResponseDto> {
    try {
      this.ensureCanAccessUserNotifications(userId, actor);
      const updatedCount =
        await this.notificationQueueRepository.markAllReadForRecipientUserId(
          userId,
          actor.id,
        );

      return { updatedCount };
    } catch (error) {
      handleModuleError(error, this.logger, 'Mark all notifications read');
    }
  }

  private ensureCanAccessUserNotifications(
    userId: string,
    actor: AuthenticatedUser,
  ): void {
    if (actor.isSuperAdmin || actor.id === userId) {
      return;
    }

    throwAppError(ErrorCode.PERMISSION_DENIED, 'Permission denied', {
      userId,
      actorUserId: actor.id,
    });
  }

  private async getAccessibleNotification(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<NotificationQueueEntity> {
    const notification = await this.notificationQueueRepository.findInAppById(id);
    if (!notification) {
      throwAppError(
        ErrorCode.NOTIFICATION_NOT_FOUND,
        'Notification not found',
        { notificationId: id },
      );
    }

    this.ensureCanAccessUserNotifications(notification.recipientUserId, actor);

    return notification;
  }

  private toResponseDto(
    notification: NotificationQueueEntity,
  ): NotificationResponseDto {
    return {
      id: notification.id,
      eventId: notification.eventId,
      recipientUserId: notification.recipientUserId,
      type: notification.type,
      title: notification.subject,
      message: notification.body,
      subject: notification.subject,
      body: notification.body,
      linkUrl: notification.linkUrl ?? null,
      isRead: notification.isRead,
      readAt: notification.readAt ?? null,
      createdAt: notification.createdAt,
    };
  }
}
