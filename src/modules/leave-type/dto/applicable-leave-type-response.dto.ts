import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeaveEligibilityRuleDto } from '../../leave-policy/dto/leave-policy-rules.dto';

export class LeaveQuotaRuleDto {
  @ApiProperty({ example: 'YEARLY' })
  allocationType: 'YEARLY';

  @ApiProperty({ example: 18 })
  days: number;
}

export class ApplicableLeavePolicyDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  policyId: string;

  @ApiProperty({ example: 'Annual Leave - Full Time' })
  policyName: string;

  @ApiProperty({ example: true })
  isPaid: boolean;

  @ApiProperty({ example: true })
  isHalfDayAllowed: boolean;

  @ApiProperty({ example: false })
  requiresDocument: boolean;

  @ApiProperty({ example: false })
  sandwichRule: boolean;

  @ApiProperty({ example: false })
  disableQuotaProration: boolean;

  @ApiProperty({ example: '2026-01-01' })
  effectiveFrom: string;

  @ApiProperty({ example: '2026-12-31' })
  effectiveTo: string;

  @ApiProperty({ type: LeaveQuotaRuleDto })
  leaveQuotaRule: LeaveQuotaRuleDto;

  @ApiPropertyOptional({ type: LeaveEligibilityRuleDto, nullable: true })
  leaveEligibilityRule?: LeaveEligibilityRuleDto | null;
}

export class ApplicableLeaveTypeResponseDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  leaveTypeId: string;

  @ApiProperty({ example: 'Annual Leave' })
  name: string;

  @ApiProperty({ example: 'AL' })
  code: string;

  @ApiPropertyOptional({ example: '#2563EB' })
  colorHex?: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ type: [ApplicableLeavePolicyDto] })
  applicablePolicies: ApplicableLeavePolicyDto[];
}
