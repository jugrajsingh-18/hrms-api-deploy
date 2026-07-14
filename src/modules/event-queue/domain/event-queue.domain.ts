export enum EventQueueStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  PARTIAL = 'partial',
  FAILED = 'failed',
}

export enum EventQueueType {
  YEARLY_LEAVE_BALANCE_ALLOCATION = 'yearly_leave_balance_allocation',
  EXPERIENCE_SLAB_TRANSITION = 'experience_slab_transition',
}

export type EventQueueFailureDetail = {
  userId: string;
  reason: string;
  code?: string;
};

export type YearlyAllocationPayload = {
  leavePolicyId: string;
  targetYear: number;
  trigger: 'scheduled' | 'manual';
  dryRun?: boolean;
};

export type ExperienceSlabTransitionPayload = {
  leavePolicyId: string;
  targetYear: number;
  trigger: 'scheduled' | 'manual';
  dryRun?: boolean;
};

export type EventQueueDomainProps = {
  id?: string;
  eventType: EventQueueType | string;
  status: EventQueueStatus;
  idempotencyKey: string;
  payload?: YearlyAllocationPayload | ExperienceSlabTransitionPayload | Record<string, unknown>;
  processedCount?: number;
  skippedCount?: number;
  failedCount?: number;
  failureDetails?: EventQueueFailureDetail[];
  startedAt?: Date;
  completedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
};

export class EventQueueDomain {
  id?: string;
  eventType: EventQueueType | string;
  status: EventQueueStatus;
  idempotencyKey: string;
  payload?: YearlyAllocationPayload | ExperienceSlabTransitionPayload | Record<string, unknown>;
  processedCount: number;
  skippedCount: number;
  failedCount: number;
  failureDetails?: EventQueueFailureDetail[];
  startedAt?: Date;
  completedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;

  constructor(props: EventQueueDomainProps) {
    this.id = props.id;
    this.eventType = props.eventType;
    this.status = props.status;
    this.idempotencyKey = props.idempotencyKey;
    this.payload = props.payload;
    this.processedCount = props.processedCount ?? 0;
    this.skippedCount = props.skippedCount ?? 0;
    this.failedCount = props.failedCount ?? 0;
    this.failureDetails = props.failureDetails;
    this.startedAt = props.startedAt;
    this.completedAt = props.completedAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.createdBy = props.createdBy;
  }
}
