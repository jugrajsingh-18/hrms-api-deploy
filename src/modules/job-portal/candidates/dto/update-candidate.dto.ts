import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  Allow,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  ValidateIf,
} from 'class-validator';
import {
  CandidateStatus,
  CandidateSubStatus,
} from '../domain/candidate-status.enum';

const toOptionalTrimmedString = ({
  value,
}: {
  value: unknown;
}): string | null | undefined => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
};

const toStringArray = ({ value }: { value: unknown }): string[] | null | undefined => {
  if (value === undefined || value === '') return undefined;
  if (value === null) return null;
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => String(item).split(','))
      .map((item) => item.trim())
      .filter(Boolean);
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return undefined;

    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => String(item).trim())
          .filter(Boolean);
      }
    } catch {
      // fall back to comma-separated values
    }

    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [String(value).trim()].filter(Boolean);
};

export class UpdateCandidateDto {
  @ApiPropertyOptional({ example: 'Morgan' })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 150)
  name?: string;

  @ApiPropertyOptional({ example: 'morgan@example.com' })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(toOptionalTrimmedString)
  @IsEmail()
  @Length(1, 255)
  email?: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 30)
  contact?: string;

  @ApiPropertyOptional({
    example: '34afc4dc-b8f6-4b1e-8179-57bce23565da',
    nullable: true,
  })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsUUID('4')
  candidateAppliedFor?: string | null;

  @ApiPropertyOptional({ example: 'LinkedIn' })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 100)
  leadSource?: string;

  @ApiPropertyOptional({ example: '1 year 6 months' })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 255)
  experience?: string;

  @ApiPropertyOptional({
    example:
      '/uploads/candidates/1782295727325-Updated-Sick-Leave-Request-Email-Sample.pdf',
    nullable: true,
  })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 1000)
  filePath?: string | null;

  @ApiPropertyOptional({ example: 'Ahmedabad', nullable: true })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 150)
  currentJobLocation?: string | null;

  @ApiPropertyOptional({ example: '30 days', nullable: true })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 255)
  noticePeriod?: string | null;

  @ApiPropertyOptional({ example: 'Blobstation', nullable: true })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 255)
  currentOrganization?: string | null;

  @ApiPropertyOptional({ example: '12.5 LPA', nullable: true })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 255)
  currentCTC?: string | null;

  @ApiPropertyOptional({ example: '18 LPA', nullable: true })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 255)
  expectedCTC?: string | null;

  @ApiPropertyOptional({ example: 'Software Engineer', nullable: true })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 255)
  previousPosition?: string | null;

  @ApiPropertyOptional({ example: 'Riya Shah', nullable: true })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 255)
  refName?: string | null;

  @ApiPropertyOptional({
    enum: CandidateStatus,
    example: CandidateStatus.TODO,
    nullable: true,
  })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsEnum(CandidateStatus)
  status?: CandidateStatus | null;

  @ApiPropertyOptional({
    enum: CandidateSubStatus,
    example: CandidateSubStatus.HR_REVIEW,
    nullable: true,
  })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsEnum(CandidateSubStatus)
  subStatus?: CandidateSubStatus | null;

  @ApiPropertyOptional({
    example: 'Prefers hybrid role and can join in 30 days.',
    nullable: true,
  })
  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 5000)
  additionalInfo?: string | null;

  @ApiPropertyOptional({
    type: [String],
    example: ['c0d3024b-a167-4b6c-a18a-32d54d656f81'],
    nullable: true,
  })
  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  candidateAccessUserIds?: string[] | null;

  @ApiPropertyOptional({
    type: [String],
    example: ['c0d3024b-a167-4b6c-a18a-32d54d656f81'],
    nullable: true,
    description:
      'Alias for candidateAccessUserIds. Accepts user UUIDs that should have secure access.',
  })
  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  candidateAccess?: string[] | null;
}

export class UpdateCandidateMultipartDto extends UpdateCandidateDto {
  @ApiPropertyOptional({
    type: 'string',
    format: 'binary',
    description: 'Optional resume file to replace the existing candidate resume.',
  })
  @IsOptional()
  @Allow()
  file?: unknown;
}
