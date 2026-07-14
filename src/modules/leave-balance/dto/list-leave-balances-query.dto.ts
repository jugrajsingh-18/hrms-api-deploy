import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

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

export class ListLeaveBalancesQueryDto {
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
      'Search employee name, email, employee code, policy name, or leave-type name.',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  leaveTypeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  leavePolicyId?: string;

  @ApiPropertyOptional({ example: 2026 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  hasRemainingBalance?: boolean;

  @ApiPropertyOptional({
    enum: ['employee'],
    description: 'When set to employee, returns aggregated employee summaries.',
  })
  @IsOptional()
  @IsIn(['employee'])
  groupBy?: 'employee';

  @ApiPropertyOptional({
    enum: [
      'allocatedDays',
      'carryForwardDays',
      'usedDays',
      'remainingDays',
      'year',
      'createdAt',
      'updatedAt',
      'totalRemainingDays',
      'fullName',
    ],
    default: 'createdAt',
  })
  @IsOptional()
  @IsIn([
    'allocatedDays',
    'carryForwardDays',
    'usedDays',
    'remainingDays',
    'year',
    'createdAt',
    'updatedAt',
    'totalRemainingDays',
    'fullName',
  ])
  sortBy?:
    | 'allocatedDays'
    | 'carryForwardDays'
    | 'usedDays'
    | 'remainingDays'
    | 'year'
    | 'createdAt'
    | 'updatedAt'
    | 'totalRemainingDays'
    | 'fullName';

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'], default: 'DESC' })
  @IsOptional()
  @Transform(({ value }) => toSortOrder(value))
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}
