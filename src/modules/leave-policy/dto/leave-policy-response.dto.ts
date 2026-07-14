import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LeaveEligibilityRuleDto,
  LeavePolicyRuleSlabDto,
} from './leave-policy-rules.dto';

export class LeavePolicyLeaveTypeResponseDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  id: string;

  @ApiProperty({ example: 'Annual Leave' })
  name: string;

  @ApiProperty({ example: 'ANNUAL' })
  code: string;

  @ApiPropertyOptional({ example: '#4CAF50' })
  colorHex?: string;

  @ApiProperty({ example: true })
  isActive: boolean;
}

export class LeavePolicyResponseDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  id: string;

  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  leaveTypeId: string;

  @ApiProperty({ example: 'FY 2025-26' })
  name: string;

  @ApiProperty({ example: '2026-04-01' })
  effectiveFrom: string;

  @ApiProperty({ example: '2027-03-31' })
  effectiveTo: string;

  @ApiProperty({ example: '2027-03-31' })
  carryForwardDate: string;

  @ApiProperty({ example: true })
  isPaid: boolean;

  @ApiProperty({ example: true })
  isHalfDayAllowed: boolean;

  @ApiProperty({ example: false })
  sandwichRule: boolean;

  @ApiProperty({ example: false })
  disableQuotaProration: boolean;

  @ApiProperty({ example: true })
  requiresDocument: boolean;

  @ApiProperty({ example: 0 })
  minNoticeDays: number;

  @ApiPropertyOptional({
    example: 15,
    description:
      'Minimum total service months (including probation) required before leave benefits can be used',
    nullable: true,
  })
  benefitMinServiceMonths?: number | null;

  @ApiPropertyOptional({
    description: 'Policy rule metadata used by the rule engine',
    nullable: true,
  })
  ruleLogic?: Record<string, unknown> | null;

  @ApiProperty({ type: [LeavePolicyRuleSlabDto] })
  leavePolicyRules: LeavePolicyRuleSlabDto[];

  @ApiPropertyOptional({ type: LeaveEligibilityRuleDto, nullable: true })
  leaveEligibilityRules?: LeaveEligibilityRuleDto | null;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiPropertyOptional({ example: '2026-06-14T10:00:00.000Z' })
  createdAt?: Date;

  @ApiPropertyOptional({ example: '2026-06-14T10:00:00.000Z' })
  updatedAt?: Date;

  @ApiPropertyOptional({ type: LeavePolicyLeaveTypeResponseDto })
  leaveType?: LeavePolicyLeaveTypeResponseDto;

  @ApiPropertyOptional({
    example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d',
  })
  createdBy?: string;

  @ApiPropertyOptional({
    example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d',
  })
  updatedBy?: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  createdByName?: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  updatedByName?: string;
}
