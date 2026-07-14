import { JobPortalNotificationEventType } from './job-portal-notification-event-type.enum';

export type CandidateAssignedEventPayload = {
  candidateId: string;
  candidateName: string;
  boardId: string;
  boardName: string;
  subStatus?: string | null;
  assignedUserIds: string[];
  assignedBy: string;
  linkUrl: string;
};

export type CommentMentionedEventPayload = {
  candidateId: string;
  candidateName: string;
  commentId: string;
  commentText: string;
  mentionedUserIds: string[];
  commentedBy: string;
  linkUrl: string;
};

export type SecureAccessGrantedEventPayload = {
  candidateId: string;
  candidateName: string;
  grantedUserIds: string[];
  grantedBy: string;
  linkUrl: string;
};

export type CandidateStageUpdatedEventPayload = {
  candidateId: string;
  candidateName: string;
  status: string;
  subStatus?: string | null;
  updatedBy: string;
  recipientUserIds: string[];
  linkUrl: string;
};

export type BoardAssigneeAddedEventPayload = {
  boardId: string;
  boardName: string;
  addedUserIds: string[];
  addedBy: string;
  linkUrl: string;
};

export type LeaveBalanceUpdatedEventPayload = {
  year: number;
  leavePolicyId: string;
  recipientUserIds: string[];
  linkUrl: string;
};

export type JobPortalEventPayloadMap = {
  [JobPortalNotificationEventType.CANDIDATE_ASSIGNED]: CandidateAssignedEventPayload;
  [JobPortalNotificationEventType.COMMENT_MENTIONED]: CommentMentionedEventPayload;
  [JobPortalNotificationEventType.SECURE_ACCESS_GRANTED]: SecureAccessGrantedEventPayload;
  [JobPortalNotificationEventType.STAGE_UPDATED]: CandidateStageUpdatedEventPayload;
  [JobPortalNotificationEventType.BOARD_ASSIGNEE_ADDED]: BoardAssigneeAddedEventPayload;
  [JobPortalNotificationEventType.LEAVE_BALANCE_UPDATED]: LeaveBalanceUpdatedEventPayload;
};

export type AnyJobPortalEventPayload =
  JobPortalEventPayloadMap[JobPortalNotificationEventType];
