import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum RoleSortBy {
  NAME = 'name',
  IDENTIFIER = 'identifier',
}

export enum RoleSortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

export class RoleQueryDto {
  @ApiPropertyOptional({
    description: 'Searches name, identifier, and description',
    example: 'manager',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 'hr_manager' })
  @IsOptional()
  @IsString()
  identifier?: string;

  @ApiPropertyOptional({ enum: RoleSortBy, default: RoleSortBy.NAME })
  @IsOptional()
  @IsEnum(RoleSortBy)
  sortBy = RoleSortBy.NAME;

  @ApiPropertyOptional({ enum: RoleSortOrder, default: RoleSortOrder.ASC })
  @IsOptional()
  @IsEnum(RoleSortOrder)
  sortOrder = RoleSortOrder.ASC;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset = 0;
}
