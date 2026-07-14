export type LeaveApplicationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export type LeaveApplicationActionContext = {
  status: LeaveApplicationStatus;
  userId: string;
  reviewedBy?: string;
  fromDate: string;
  deletedAt?: Date | null;
};

export type LeaveApplicationActorContext = {
  id: string;
  isSuperAdmin: boolean;
  canReadAll: boolean;
  canApprove: boolean;
};

export function canUpdateLeaveApplication(
  application: LeaveApplicationActionContext,
  actor: LeaveApplicationActorContext,
): boolean {
  if (application.deletedAt) {
    return false;
  }

  return application.userId === actor.id && application.status === 'pending';
}

export function canCancelLeaveApplication(
  application: LeaveApplicationActionContext,
  actor: LeaveApplicationActorContext,
): boolean {
  if (application.deletedAt) {
    return false;
  }

  if (application.status === 'rejected' || application.status === 'cancelled') {
    return false;
  }

  const isOwner = application.userId === actor.id;
  const isProductAdmin = actor.isSuperAdmin || actor.canReadAll;

  if (!isOwner && !isProductAdmin) {
    return false;
  }

  if (application.status === 'pending') {
    return true;
  }

  return false;
}

export function canApproveLeaveApplication(
  application: LeaveApplicationActionContext,
  actor: LeaveApplicationActorContext,
): boolean {
  if (application.deletedAt || application.status !== 'pending') {
    return false;
  }

  // Applicants cannot review their own leave request.
  if (application.userId === actor.id) {
    return false;
  }

  if (actor.isSuperAdmin || actor.canApprove) {
    return true;
  }

  return application.reviewedBy === actor.id;
}

export function canRejectLeaveApplication(
  application: LeaveApplicationActionContext,
  actor: LeaveApplicationActorContext,
): boolean {
  return canApproveLeaveApplication(application, actor);
}
