import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const toBoolean = (value: unknown): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

const toSortOrder = (value: unknown): unknown => {
  if (typeof value === 'string') {
    return value.toLowerCase();
  }

  return value;
};

@ValidatorConstraint({ name: 'leavePolicyEffectiveDateRange', async: false })
class LeavePolicyEffectiveDateRangeConstraint implements ValidatorConstraintInterface {
  validate(_: unknown, args: ValidationArguments): boolean {
    const object = args.object as ListLeavePoliciesQueryDto;
    if (!object.effectiveFrom || !object.effectiveTo) {
      return true;
    }

    return object.effectiveFrom <= object.effectiveTo;
  }

  defaultMessage(): string {
    return 'effectiveFrom must be less than or equal to effectiveTo';
  }
}

export class ListLeavePoliciesQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Policy Name filter. Case-insensitive partial match on policy name, leave type name, or leave type code.',
    example: 'FY 2025',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description:
      'Leave Type filter. Omit to return policies for all leave types.',
    example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d',
  })
  @IsOptional()
  @IsUUID()
  leaveTypeId?: string;

  @ApiPropertyOptional({
    description:
      'Status filter. true = Active, false = Inactive. Omit to include all statuses.',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  isPaid?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  isHalfDayAllowed?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  sandwichRule?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  requiresDocument?: boolean;

  @ApiPropertyOptional({
    description:
      'Period From filter (YYYY-MM-DD). Returns policies whose effective period starts on or after this date. Used with effectiveTo for containment filtering.',
    example: '2026-04-01',
  })
  @IsOptional()
  @Matches(DATE_ONLY_PATTERN, {
    message: 'effectiveFrom must be in YYYY-MM-DD format',
  })
  @IsDateString()
  effectiveFrom?: string;

  @ApiPropertyOptional({
    description:
      'Period To filter (YYYY-MM-DD). Returns policies whose effective period ends on or before this date. Used with effectiveFrom for containment filtering.',
    example: '2027-03-31',
  })
  @IsOptional()
  @Matches(DATE_ONLY_PATTERN, {
    message: 'effectiveTo must be in YYYY-MM-DD format',
  })
  @IsDateString()
  @Validate(LeavePolicyEffectiveDateRangeConstraint)
  effectiveTo?: string;

  @ApiPropertyOptional({
    enum: [
      'name',
      'effectiveFrom',
      'effectiveTo',
      'minNoticeDays',
      'createdAt',
      'updatedAt',
    ],
    default: 'createdAt',
  })
  @IsOptional()
  @IsIn([
    'name',
    'effectiveFrom',
    'effectiveTo',
    'minNoticeDays',
    'createdAt',
    'updatedAt',
  ])
  sortBy?:
    | 'name'
    | 'effectiveFrom'
    | 'effectiveTo'
    | 'minNoticeDays'
    | 'createdAt'
    | 'updatedAt';

  @ApiPropertyOptional({
    enum: ['ASC', 'DESC'],
    default: 'DESC',
  })
  @IsOptional()
  @Transform(({ value }) => toSortOrder(value))
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}
