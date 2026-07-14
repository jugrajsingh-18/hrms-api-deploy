import { BadRequestException } from '@nestjs/common';
import {
  AnyJobPortalEventPayload,
  BoardAssigneeAddedEventPayload,
  CandidateAssignedEventPayload,
  CandidateStageUpdatedEventPayload,
  CommentMentionedEventPayload,
  LeaveBalanceUpdatedEventPayload,
  SecureAccessGrantedEventPayload,
} from '../domain/job-portal-notification-event.contracts';
import { JobPortalNotificationEventType } from '../domain/job-portal-notification-event-type.enum';

function assertString(value: unknown, field: string): void {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException(`${field} is required`);
  }
}

function assertStringArray(value: unknown, field: string): void {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some((item) => typeof item !== 'string' || !item.trim())
  ) {
    throw new BadRequestException(`${field} must contain at least one valid id`);
  }
}

function validateCandidateAssignedPayload(
  payload: CandidateAssignedEventPayload,
): void {
  assertString(payload.candidateId, 'candidateId');
  assertString(payload.candidateName, 'candidateName');
  assertString(payload.boardId, 'boardId');
  assertString(payload.boardName, 'boardName');
  if (payload.subStatus !== undefined && payload.subStatus !== null) {
    assertString(payload.subStatus, 'subStatus');
  }
  assertStringArray(payload.assignedUserIds, 'assignedUserIds');
  assertString(payload.assignedBy, 'assignedBy');
  assertString(payload.linkUrl, 'linkUrl');
}

function validateCommentMentionedPayload(
  payload: CommentMentionedEventPayload,
): void {
  assertString(payload.candidateId, 'candidateId');
  assertString(payload.candidateName, 'candidateName');
  assertString(payload.commentId, 'commentId');
  assertString(payload.commentText, 'commentText');
  assertStringArray(payload.mentionedUserIds, 'mentionedUserIds');
  assertString(payload.commentedBy, 'commentedBy');
  assertString(payload.linkUrl, 'linkUrl');
}

function validateSecureAccessGrantedPayload(
  payload: SecureAccessGrantedEventPayload,
): void {
  assertString(payload.candidateId, 'candidateId');
  assertString(payload.candidateName, 'candidateName');
  assertStringArray(payload.grantedUserIds, 'grantedUserIds');
  assertString(payload.grantedBy, 'grantedBy');
  assertString(payload.linkUrl, 'linkUrl');
}

function validateStageUpdatedPayload(
  payload: CandidateStageUpdatedEventPayload,
): void {
  assertString(payload.candidateId, 'candidateId');
  assertString(payload.candidateName, 'candidateName');
  assertString(payload.status, 'status');
  if (payload.subStatus !== undefined && payload.subStatus !== null) {
    assertString(payload.subStatus, 'subStatus');
  }
  assertString(payload.updatedBy, 'updatedBy');
  assertStringArray(payload.recipientUserIds, 'recipientUserIds');
  assertString(payload.linkUrl, 'linkUrl');
}

function validateBoardAssigneeAddedPayload(
  payload: BoardAssigneeAddedEventPayload,
): void {
  assertString(payload.boardId, 'boardId');
  assertString(payload.boardName, 'boardName');
  assertStringArray(payload.addedUserIds, 'addedUserIds');
  assertString(payload.addedBy, 'addedBy');
  assertString(payload.linkUrl, 'linkUrl');
}

function validateLeaveBalanceUpdatedPayload(
  payload: LeaveBalanceUpdatedEventPayload,
): void {
  if (typeof payload.year !== 'number' || !Number.isFinite(payload.year)) {
    throw new BadRequestException('year is required');
  }
  assertString(payload.leavePolicyId, 'leavePolicyId');
  assertStringArray(payload.recipientUserIds, 'recipientUserIds');
  assertString(payload.linkUrl, 'linkUrl');
}

export function validateJobPortalEventPayload(
  type: JobPortalNotificationEventType,
  payload: AnyJobPortalEventPayload,
): void {
  switch (type) {
    case JobPortalNotificationEventType.CANDIDATE_ASSIGNED:
      return validateCandidateAssignedPayload(
        payload as CandidateAssignedEventPayload,
      );
    case JobPortalNotificationEventType.COMMENT_MENTIONED:
      return validateCommentMentionedPayload(
        payload as CommentMentionedEventPayload,
      );
    case JobPortalNotificationEventType.SECURE_ACCESS_GRANTED:
      return validateSecureAccessGrantedPayload(
        payload as SecureAccessGrantedEventPayload,
      );
    case JobPortalNotificationEventType.STAGE_UPDATED:
      return validateStageUpdatedPayload(
        payload as CandidateStageUpdatedEventPayload,
      );
    case JobPortalNotificationEventType.BOARD_ASSIGNEE_ADDED:
      return validateBoardAssigneeAddedPayload(
        payload as BoardAssigneeAddedEventPayload,
      );
    case JobPortalNotificationEventType.LEAVE_BALANCE_UPDATED:
      return validateLeaveBalanceUpdatedPayload(
        payload as LeaveBalanceUpdatedEventPayload,
      );
    default:
      throw new BadRequestException(`Unsupported event type: ${type}`);
  }
}
