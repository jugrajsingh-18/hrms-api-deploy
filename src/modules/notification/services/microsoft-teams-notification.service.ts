import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import {
  BoardAssigneeAddedEventPayload,
  CandidateAssignedEventPayload,
  CandidateStageUpdatedEventPayload,
  CommentMentionedEventPayload,
  SecureAccessGrantedEventPayload,
} from '../domain/job-portal-notification-event.contracts';
import { JobPortalNotificationEventType } from '../domain/job-portal-notification-event-type.enum';
import { NotificationQueueEntity } from '../infrastructure/entities/notification-queue.entity';
import { EventQueueRepository } from '../infrastructure/repositories/event-queue.repository';

@Injectable()
export class MicrosoftTeamsNotificationService {
  constructor(
    private readonly configService: ConfigService,
    private readonly eventQueueRepository: EventQueueRepository,
  ) {}

  async send(notification: NotificationQueueEntity): Promise<void> {
    const teamsNotificationUrl = this.configService.get<string>(
      'TEAMS_NOTIFICATION_URL',
    );

    if (!teamsNotificationUrl) {
      throw new Error('TEAMS_NOTIFICATION_URL is not configured');
    }

    const event = await this.eventQueueRepository.findById(notification.eventId);
    const resolvedLinkUrl = this.resolveAbsoluteLinkUrl(notification.linkUrl);
    const payload = {
      type: 'message',
      recipients: notification.contact,
      attachments: [
        {
          contentType: 'application/vnd.microsoft.card.adaptive',
          content: this.buildAdaptiveCard(
            notification,
            event?.data,
            resolvedLinkUrl,
          ),
        },
      ],
    };

    await axios.post(
      teamsNotificationUrl,
      payload,
      {
        timeout: 10000,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }

  private buildAdaptiveCard(
    notification: NotificationQueueEntity,
    eventData?: Record<string, unknown>,
    resolvedLinkUrl?: string | null,
  ): Record<string, unknown> {
    const card = {
      type: 'AdaptiveCard',
      $schema: 'https://adaptivecards.io/schemas/adaptive-card.json',
      version: '1.5',
      body: [] as Record<string, unknown>[],
      actions: [] as Record<string, unknown>[],
    };

    if (
      notification.type === JobPortalNotificationEventType.CANDIDATE_ASSIGNED &&
      eventData
    ) {
      const payload = eventData as CandidateAssignedEventPayload;
      card.body.push(
        {
          type: 'TextBlock',
          text: '📌 You have been assigned to a candidate',
          size: 'Large',
          weight: 'Bolder',
          wrap: true,
        },
        {
          type: 'FactSet',
          spacing: 'Medium',
          facts: [
            { title: 'Name:', value: payload.candidateName ?? '-' },
            { title: 'Board:', value: payload.boardName ?? '-' },
            { title: 'Sub Status:', value: payload.subStatus ?? '-' },
          ],
        },
      );

      if (resolvedLinkUrl) {
        card.actions.push({
          type: 'Action.OpenUrl',
          title: '👁️ View Candidate',
          url: resolvedLinkUrl,
        });
      }

      return card;
    }

    if (
      notification.type === JobPortalNotificationEventType.COMMENT_MENTIONED &&
      eventData
    ) {
      const payload = eventData as CommentMentionedEventPayload;
      card.body.push(
        {
          type: 'TextBlock',
          text: '💬 You were tagged in a comment',
          size: 'Large',
          weight: 'Bolder',
          wrap: true,
        },
        {
          type: 'FactSet',
          spacing: 'Medium',
          facts: [
            { title: 'Candidate:', value: payload.candidateName ?? '-' },
            { title: 'Commented By:', value: payload.commentedBy ?? '-' },
            { title: 'Comment:', value: payload.commentText ?? '-' },
          ],
        },
      );

      if (resolvedLinkUrl) {
        card.actions.push({
          type: 'Action.OpenUrl',
          title: '🔍 View Comment',
          url: resolvedLinkUrl,
        });
      }

      return card;
    }

    if (
      notification.type === JobPortalNotificationEventType.SECURE_ACCESS_GRANTED &&
      eventData
    ) {
      const payload = eventData as SecureAccessGrantedEventPayload;
      card.body.push(
        {
          type: 'TextBlock',
          text: '🔐 Candidate access granted',
          size: 'Large',
          weight: 'Bolder',
          wrap: true,
        },
        {
          type: 'FactSet',
          spacing: 'Medium',
          facts: [{ title: 'Candidate:', value: payload.candidateName ?? '-' }],
        },
      );
    } else if (
      notification.type === JobPortalNotificationEventType.STAGE_UPDATED &&
      eventData
    ) {
      const payload = eventData as CandidateStageUpdatedEventPayload;
      card.body.push(
        {
          type: 'TextBlock',
          text: '📍 Candidate stage updated',
          size: 'Large',
          weight: 'Bolder',
          wrap: true,
        },
        {
          type: 'FactSet',
          spacing: 'Medium',
          facts: [
            { title: 'Candidate:', value: payload.candidateName ?? '-' },
            { title: 'Status:', value: payload.status ?? '-' },
            { title: 'Sub Status:', value: payload.subStatus ?? '-' },
          ],
        },
      );
    } else if (
      notification.type === JobPortalNotificationEventType.BOARD_ASSIGNEE_ADDED &&
      eventData
    ) {
      const payload = eventData as BoardAssigneeAddedEventPayload;
      card.body.push(
        {
          type: 'TextBlock',
          text: '📋 You were added to a board',
          size: 'Large',
          weight: 'Bolder',
          wrap: true,
        },
        {
          type: 'FactSet',
          spacing: 'Medium',
          facts: [{ title: 'Board:', value: payload.boardName ?? '-' }],
        },
      );
    } else {
      card.body.push(
        {
          type: 'TextBlock',
          text: notification.subject,
          size: 'Large',
          weight: 'Bolder',
          wrap: true,
        },
        {
          type: 'TextBlock',
          text: notification.body,
          wrap: true,
          spacing: 'Medium',
        },
      );
    }

    if (resolvedLinkUrl) {
      card.actions.push({
        type: 'Action.OpenUrl',
        title: 'View Notification',
        url: resolvedLinkUrl,
      });
    }

    return card;
  }

  private resolveAbsoluteLinkUrl(linkUrl?: string | null): string | null {
    if (!linkUrl) {
      return null;
    }

    if (/^https?:\/\//i.test(linkUrl)) {
      return linkUrl;
    }

    const configuredBaseUrl =
      this.configService.get<string>('HRMS_WEB_APP_URL') ??
      this.configService.get<string>('CORS_ORIGINS')?.split(',')[0]?.trim();

    if (!configuredBaseUrl) {
      return linkUrl;
    }

    const normalizedBaseUrl = configuredBaseUrl.endsWith('/')
      ? configuredBaseUrl.slice(0, -1)
      : configuredBaseUrl;
    const normalizedPath = linkUrl.startsWith('/') ? linkUrl : `/${linkUrl}`;

    return `${normalizedBaseUrl}${normalizedPath}`;
  }
}
