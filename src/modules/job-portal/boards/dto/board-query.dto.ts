import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum BoardSortBy {
  NAME = 'name',
  ASSIGNED_CANDIDATE_COUNT = 'assignedCandidateCount',
  IS_ENABLED = 'isEnabled',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export enum BoardSortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

const toBoolean = (value: unknown): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class BoardQueryDto {
  @ApiPropertyOptional({ type: Number, default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ type: Number, default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;

  @ApiPropertyOptional({
    description: 'Searches board name',
    example: 'developer',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ type: Boolean, example: true })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  isEnabled?: boolean;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Filters boards by secure access flag when configured',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  hasSecureAccess?: boolean;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    example: '2026-06-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    example: '2026-06-30T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @ApiPropertyOptional({
    enum: BoardSortBy,
    default: BoardSortBy.CREATED_AT,
  })
  @IsOptional()
  @IsEnum(BoardSortBy)
  sortBy = BoardSortBy.CREATED_AT;

  @ApiPropertyOptional({
    enum: BoardSortOrder,
    default: BoardSortOrder.DESC,
  })
  @IsOptional()
  @IsEnum(BoardSortOrder)
  sortOrder = BoardSortOrder.DESC;
}
