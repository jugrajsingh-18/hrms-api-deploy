export type LeaveApplicationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export type HalfDayType = 'first_half' | 'second_half';

export type LeaveApplicationDomainProps = {
  id: string;
  userId: string;
  leavePolicyId: string;
  fromDate: string;
  toDate: string;
  isHalfDay: boolean;
  halfDayType?: HalfDayType;
  numberOfDays: number;
  reason: string;
  documentUrl?: string;
  leavePolicySnapshot: Record<string, unknown>;
  status: LeaveApplicationStatus;
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewerComments?: string;
  cancellationReason?: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedAt?: Date;
  deletedBy?: string;
};

export class LeaveApplicationDomain {
  constructor(private readonly props: LeaveApplicationDomainProps) {}

  toJSON(): LeaveApplicationDomainProps {
    return this.props;
  }
}
