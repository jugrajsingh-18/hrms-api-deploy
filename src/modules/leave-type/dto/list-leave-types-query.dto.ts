import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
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

export class ListLeaveTypesQueryDto {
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
    description: 'Search by leave type name or code',
    example: 'annual',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Include inactive leave types in results',
    example: false,
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  includeInactive?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by active status. When omitted, inactive records are excluded unless includeInactive=true.',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by creation date (inclusive, ISO 8601 date or datetime)',
    example: '2026-06-26',
  })
  @IsOptional()
  @IsDateString()
  created?: string;

  @ApiPropertyOptional({
    description: 'Field to sort by',
    enum: ['name', 'code', 'isActive', 'createdAt', 'updatedAt'],
    default: 'createdAt',
  })
  @IsOptional()
  @IsIn(['name', 'code', 'isActive', 'createdAt', 'updatedAt'])
  sortBy?: 'name' | 'code' | 'isActive' | 'createdAt' | 'updatedAt';

  @ApiPropertyOptional({
    description: 'Sort direction',
    enum: ['ASC', 'DESC'],
    default: 'DESC',
  })
  @IsOptional()
  @Transform(({ value }) => toSortOrder(value))
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}
