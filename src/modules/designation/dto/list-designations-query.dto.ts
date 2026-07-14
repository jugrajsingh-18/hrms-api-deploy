import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

const toSortOrder = (value: unknown): unknown => {
  if (typeof value === 'string') return value.toLowerCase();
  return value;
};

export class ListDesignationsQueryDto {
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
    description: 'Search by designation name',
    example: 'engineer',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by department id',
    example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d',
  })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({
    description: 'Filter by creation date (ISO 8601 date or datetime)',
    example: '2026-07-09',
  })
  @IsOptional()
  @IsDateString()
  created?: string;

  @ApiPropertyOptional({
    description: 'Field to sort by',
    enum: ['name', 'departmentId', 'createdAt', 'updatedAt'],
    default: 'createdAt',
  })
  @IsOptional()
  @IsIn(['name', 'departmentId', 'createdAt', 'updatedAt'])
  sortBy?: 'name' | 'departmentId' | 'createdAt' | 'updatedAt';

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
