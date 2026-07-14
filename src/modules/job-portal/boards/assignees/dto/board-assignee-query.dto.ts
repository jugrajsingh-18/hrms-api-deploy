import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum BoardAssigneeSortBy {
  USER_NAME = 'userName',
  ASSIGNED_AT = 'assignedAt',
  HAS_SECURE_ACCESS = 'hasSecureAccess',
}

export enum BoardAssigneeSortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

const toBoolean = (value: unknown): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class BoardAssigneeQueryDto {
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
    description: 'Searches assignee username, work email, or employee code',
    example: 'jay',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ type: Boolean, example: true })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  hasSecureAccess?: boolean;

  @ApiPropertyOptional({
    enum: BoardAssigneeSortBy,
    default: BoardAssigneeSortBy.ASSIGNED_AT,
  })
  @IsOptional()
  @IsEnum(BoardAssigneeSortBy)
  sortBy = BoardAssigneeSortBy.ASSIGNED_AT;

  @ApiPropertyOptional({
    enum: BoardAssigneeSortOrder,
    default: BoardAssigneeSortOrder.DESC,
  })
  @IsOptional()
  @IsEnum(BoardAssigneeSortOrder)
  sortOrder = BoardAssigneeSortOrder.DESC;
}
