import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { LeavePolicyEntity } from '../../../leave-policy/infrastructure/entities/leave-policy.entity';
import { LeaveTypeEntity } from '../../../leave-type/infrastructure/entities/leave-type.entity';
import { UserEntity } from '../../../user/infrastructure/entities/user.entity';

@Entity({ name: 'leave_balances' })
export class LeaveBalanceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'leave_policy_id', type: 'uuid' })
  leavePolicyId: string;

  @Column({ type: 'smallint' })
  year: number;

  @Column({
    name: 'allocated_days',
    type: 'decimal',
    precision: 5,
    scale: 1,
    default: 0,
  })
  allocatedDays: number;

  @Column({
    name: 'carry_forward_days',
    type: 'decimal',
    precision: 5,
    scale: 1,
    default: 0,
  })
  carryForwardDays: number;

  @Column({
    name: 'used_days',
    type: 'decimal',
    precision: 5,
    scale: 1,
    default: 0,
  })
  usedDays: number;

  @Column({
    name: 'remaining_days',
    type: 'decimal',
    precision: 5,
    scale: 1,
    insert: false,
    update: false,
  })
  remainingDays: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string;

  user?: UserEntity;
  leavePolicy?: LeavePolicyEntity;
  leaveType?: LeaveTypeEntity;
}
