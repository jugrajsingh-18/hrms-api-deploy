import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  LeaveEligibilityRuleDto,
  LeavePolicyRuleSlabDto,
} from './leave-policy-rules.dto';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class CreateLeavePolicyDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  @IsUUID()
  leaveTypeId: string;

  @ApiProperty({ example: 'FY 2025-26' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: '2026-04-01' })
  @Matches(DATE_ONLY_PATTERN, {
    message: 'effectiveFrom must be in YYYY-MM-DD format',
  })
  effectiveFrom: string;

  @ApiProperty({ example: '2027-03-31' })
  @Matches(DATE_ONLY_PATTERN, {
    message: 'effectiveTo must be in YYYY-MM-DD format',
  })
  effectiveTo: string;

  @ApiProperty({ example: '2027-03-31' })
  @Matches(DATE_ONLY_PATTERN, {
    message: 'carryForwardDate must be in YYYY-MM-DD format',
  })
  carryForwardDate: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  isPaid: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  isHalfDayAllowed: boolean;

  @ApiProperty({ example: false })
  @IsBoolean()
  sandwichRule: boolean;

  @ApiProperty({ example: false, default: false })
  @IsBoolean()
  disableQuotaProration: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  requiresDocument: boolean;

  @ApiProperty({ example: 0 })
  @IsInt()
  @Min(0)
  @Max(365)
  minNoticeDays: number;

  @ApiPropertyOptional({
    example: 15,
    description:
      'Minimum total service months (including probation) required before leave benefits can be used. Omit for no minimum.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(600)
  benefitMinServiceMonths?: number | null;

  @ApiProperty({
    type: [LeavePolicyRuleSlabDto],
    example: [
      {
        min_experience_months: 0,
        max_experience_months: 23,
        annual_quota: 12,
        carry_forward_max: 3,
      },
      {
        min_experience_months: 24,
        max_experience_months: 59,
        annual_quota: 15,
        carry_forward_max: 5,
      },
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LeavePolicyRuleSlabDto)
  leavePolicyRules: LeavePolicyRuleSlabDto[];

  @ApiPropertyOptional({
    type: LeaveEligibilityRuleDto,
    example: {
      operator: 'OR',
      rules: [
        {
          operator: 'AND',
          rules: [
            { field: 'gender', operator: 'eq', value: 'female' },
            { field: 'marital_status', operator: 'eq', value: 'married' },
          ],
        },
        { field: 'employment_type', operator: 'eq', value: 'contractor' },
      ],
    },
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LeaveEligibilityRuleDto)
  leaveEligibilityRules?: LeaveEligibilityRuleDto | null;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
