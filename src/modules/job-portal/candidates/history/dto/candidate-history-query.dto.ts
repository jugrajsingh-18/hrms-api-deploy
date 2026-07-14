import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';

export enum CandidateHistorySortBy {
  CREATED_AT = 'createdAt',
}

export enum CandidateHistorySortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

export class CandidateHistoryQueryDto {
  @ApiPropertyOptional({
    example: 'Status Updated',
    description: 'Filter history by action.',
  })
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({
    example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d',
    description: 'Filter history by creator user id.',
  })
  @IsOptional()
  @IsUUID('4')
  createdBy?: string;

  @ApiPropertyOptional({
    example: '2026-07-03',
    description: 'Filter history created on this UTC date.',
  })
  @IsOptional()
  @IsDateString()
  createdAt?: string;

  @ApiPropertyOptional({
    enum: CandidateHistorySortBy,
    default: CandidateHistorySortBy.CREATED_AT,
  })
  @IsOptional()
  @IsEnum(CandidateHistorySortBy)
  sortBy: CandidateHistorySortBy = CandidateHistorySortBy.CREATED_AT;

  @ApiPropertyOptional({
    enum: CandidateHistorySortOrder,
    default: CandidateHistorySortOrder.DESC,
  })
  @IsOptional()
  @IsEnum(CandidateHistorySortOrder)
  sortOrder: CandidateHistorySortOrder = CandidateHistorySortOrder.DESC;
}
