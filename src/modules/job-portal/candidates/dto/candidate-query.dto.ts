import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  CandidateStatus,
  CandidateSubStatus,
} from '../domain/candidate-status.enum';

export enum CandidateSortBy {
  NAME = 'name',
  EMAIL = 'email',
  EXPERIENCE = 'experience',
  CURRENT_CTC = 'currentCTC',
  EXPECTED_CTC = 'expectedCTC',
  STATUS = 'status',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export enum CandidateSortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

const toOptionalNumber = ({ value }: { value: unknown }): unknown => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  return Number(value);
};

export class CandidateQueryDto {
  @ApiPropertyOptional({ type: Number, example: 1, default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({
    type: Number,
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;

  @ApiPropertyOptional({
    example: 'alex backend engineer',
    description:
      'Searches name, email, contact, current organization and etc...',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: CandidateStatus, example: CandidateStatus.TODO })
  @IsOptional()
  @IsEnum(CandidateStatus)
  status?: CandidateStatus;

  @ApiPropertyOptional({
    enum: CandidateSubStatus,
    example: CandidateSubStatus.HR_REVIEW,
  })
  @IsOptional()
  @IsEnum(CandidateSubStatus)
  subStatus?: CandidateSubStatus;

  @ApiPropertyOptional({
    example: '2d7f0d2f-77e3-4f20-b283-b27d39a1e59e',
    description: 'Candidate applied-for job opening id.',
  })
  @IsOptional()
  @IsUUID('4')
  candidateAppliedFor?: string;

  @ApiPropertyOptional({ example: 'LinkedIn' })
  @IsOptional()
  @IsString()
  leadSource?: string;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber()
  experienceMin?: number;

  @ApiPropertyOptional({ example: 8 })
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber()
  experienceMax?: number;

  @ApiPropertyOptional({ example: 'Ahmedabad' })
  @IsOptional()
  @IsString()
  currentJobLocation?: string;

  @ApiPropertyOptional({
    example: 'Software Engineer',
    description: 'Candidate previous position.',
  })
  @IsOptional()
  @IsString()
  previousPosition?: string;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  @IsOptional()
  @IsUUID('4')
  assignedUserId?: string;

  @ApiPropertyOptional({
    example: '5d8b6a7a-8b3f-4df5-9a7f-1f2d3a4b5c6d',
    description: 'Board id tied to candidate assignments.',
  })
  @IsOptional()
  @IsUUID('4')
  boardId?: string;

  @ApiPropertyOptional({
    example: 'c0d3024b-a167-4b6c-a18a-32d54d656f81',
    description: 'User id with secure access on the candidate.',
  })
  @IsOptional()
  @IsUUID('4')
  candidateAccessUserId?: string;

  @ApiPropertyOptional({
    type: String,
    example: '2026-06-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @ApiPropertyOptional({
    type: String,
    example: '2026-06-30T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @ApiPropertyOptional({
    enum: CandidateSortBy,
    enumName: 'CandidateSortBy',
    default: CandidateSortBy.CREATED_AT,
  })
  @IsOptional()
  @IsEnum(CandidateSortBy)
  sortBy: CandidateSortBy = CandidateSortBy.CREATED_AT;

  @ApiPropertyOptional({
    enum: CandidateSortOrder,
    enumName: 'CandidateSortOrder',
    default: CandidateSortOrder.DESC,
  })
  @IsOptional()
  @IsEnum(CandidateSortOrder)
  sortOrder: CandidateSortOrder = CandidateSortOrder.DESC;
}
