import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { LeavePolicyEntity } from '../../../leave-policy/infrastructure/entities/leave-policy.entity';
import { LeaveTypeEntity } from '../../../leave-type/infrastructure/entities/leave-type.entity';
import { UserEntity } from '../../../user/infrastructure/entities/user.entity';
import {
  HalfDayType,
  LeaveApplicationStatus,
} from '../../domain/leave-application.domain';

@Entity({ name: 'leave_applications' })
export class LeaveApplicationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'leave_policy_id', type: 'uuid' })
  leavePolicyId: string;

  @Column({ name: 'from_date', type: 'date' })
  fromDate: string;

  @Column({ name: 'to_date', type: 'date' })
  toDate: string;

  @Column({ name: 'is_half_day', type: 'boolean', default: false })
  isHalfDay: boolean;

  @Column({
    name: 'half_day_type',
    type: 'varchar',
    nullable: true,
  })
  halfDayType?: HalfDayType;

  @Column({ name: 'number_of_days', type: 'numeric', precision: 5, scale: 1 })
  numberOfDays: number;

  @Column({ name: 'reason', type: 'text' })
  reason: string;

  @Column({ name: 'document_url', type: 'varchar', nullable: true })
  documentUrl?: string;

  @Column({ name: 'leave_policy_snapshot', type: 'jsonb' })
  leavePolicySnapshot: Record<string, unknown>;

  @Column({
    name: 'status',
    type: 'enum',
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending',
  })
  status: LeaveApplicationStatus;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy?: string;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt?: Date;

  @Column({ name: 'reviewer_comments', type: 'text', nullable: true })
  reviewerComments?: string;

  @Column({ name: 'cancellation_reason', type: 'text', nullable: true })
  cancellationReason?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string;

  @Column({ name: 'deleted_by', type: 'uuid', nullable: true })
  deletedBy?: string;

  user?: UserEntity;
  leavePolicy?: LeavePolicyEntity;
  leaveType?: LeaveTypeEntity;
  reviewer?: UserEntity;
}
