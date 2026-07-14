import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  LeaveEligibilityRuleDto,
  LeavePolicyRuleSlabDto,
} from '../../dto/leave-policy-rules.dto';
import { LeaveTypeEntity } from '../../../leave-type/infrastructure/entities/leave-type.entity';

@Entity({ name: 'leave_policies' })
export class LeavePolicyEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'leave_type_id', type: 'uuid' })
  leaveTypeId: string;

  @Column()
  name: string;

  @Column({ name: 'effective_from', type: 'date' })
  effectiveFrom: string;

  @Column({ name: 'effective_to', type: 'date' })
  effectiveTo: string;

  @Column({ name: 'carry_forward_date', type: 'date' })
  carryForwardDate: string;

  @Column({ name: 'is_paid', type: 'boolean' })
  isPaid: boolean;

  @Column({ name: 'is_half_day_allowed', type: 'boolean' })
  isHalfDayAllowed: boolean;

  @Column({ name: 'requires_document', type: 'boolean' })
  requiresDocument: boolean;

  @Column({ name: 'min_notice_days', type: 'smallint' })
  minNoticeDays: number;

  @Column({ name: 'benefit_min_service_months', type: 'smallint', nullable: true })
  benefitMinServiceMonths?: number | null;

  @Column({ name: 'leave_policy_rules', type: 'jsonb' })
  leavePolicyRules: LeavePolicyRuleSlabDto[];

  @Column({ name: 'leave_eligibility_rules', type: 'jsonb', nullable: true })
  leaveEligibilityRules?: LeaveEligibilityRuleDto | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'sandwich_rule', type: 'boolean' })
  sandwichRule: boolean;

  @Column({
    name: 'disable_quota_proration',
    type: 'boolean',
    default: false,
  })
  disableQuotaProration: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string;

  @Column({ name: 'deleted_by', type: 'uuid', nullable: true })
  deletedBy?: string;

  leaveType?: LeaveTypeEntity;
}
