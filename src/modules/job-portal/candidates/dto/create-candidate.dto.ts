import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

const toOptionalTrimmedString = ({ value }: { value: unknown }): string | undefined => {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
};

const toStringArray = ({ value }: { value: unknown }): string[] | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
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

/** Request validation DTO (multipart body fields only; file is validated separately). */
export class CreateCandidateDto {
  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 150)
  name: string;

  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsEmail()
  @Length(1, 255)
  email: string;

  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 30)
  contact: string;

  @Transform(toOptionalTrimmedString)
  @IsOptional()
  @IsUUID('4')
  candidateAppliedFor?: string;

  @Transform(toOptionalTrimmedString)
  @IsOptional()
  @IsString()
  @Length(1, 100)
  leadSource?: string;

  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 255)
  experience: string;

  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 1000)
  filePath?: string;

  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 150)
  currentJobLocation?: string;

  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 255)
  noticePeriod?: string;

  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 255)
  currentOrganization?: string;

  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 255)
  currentCTC?: string;

  @Transform(toOptionalTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 255)
  expectedCTC?: string;

  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 255)
  previousPosition?: string;

  @Transform(toOptionalTrimmedString)
  @IsOptional()
  @IsString()
  @Length(1, 255)
  refName?: string;

  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsString()
  @Length(1, 5000)
  additionalInfo?: string;

  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  assigneeIds?: string[];

  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  candidateAccessUserIds?: string[];

  @IsOptional()
  @Transform(toOptionalTrimmedString)
  @IsUUID('4')
  boardId?: string;

  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  boardIds?: string[];
}

/** Swagger-only DTO for multipart/form-data requests. */
export class CreateCandidateMultipartDto {
  @ApiPropertyOptional({
    required: false,
    example: 'Alex Morgan',
    description: 'Candidate full name.',
  })
  name?: string;

  @ApiPropertyOptional({
    required: false,
    example: 'alex.morgan@example.com',
    description: 'Candidate email address.',
  })
  email?: string;

  @ApiPropertyOptional({
    required: false,
    example: '+91-9876543210',
    description: 'Candidate contact number.',
  })
  contact?: string;

  @ApiPropertyOptional({
    required: false,
    example: 'LinkedIn',
    description: 'Lead source.',
  })
  leadSource?: string;

  @ApiPropertyOptional({
    required: false,
    example: '5.5',
    description: 'Years of experience (sent as a form field string).',
  })
  experience?: string;

  @ApiPropertyOptional({
    required: false,
    type: 'string',
    format: 'binary',
    description: 'Resume/CV file.',
  })
  file?: Express.Multer.File;

  @ApiPropertyOptional({ example: 'Ahmedabad' })
  currentJobLocation?: string;

  @ApiPropertyOptional({
    example: '30',
    description: 'Notice period in days (sent as a form field string)',
  })
  noticePeriod?: string;

  @ApiPropertyOptional({ example: 'Blobstation' })
  currentOrganization?: string;

  @ApiPropertyOptional({
    example: '12.5',
    description: 'Current CTC (sent as a form field string)',
  })
  currentCTC?: string;

  @ApiPropertyOptional({
    example: '18',
    description: 'Expected CTC (sent as a form field string)',
  })
  expectedCTC?: string;

  @ApiPropertyOptional({ example: 'Software Engineer' })
  previousPosition?: string;

  @ApiPropertyOptional({ example: 'Riya Shah' })
  refName?: string;
  @ApiPropertyOptional({
    example: 'Prefers hybrid role and can join in 30 days.',
  })
  additionalInfo?: string;
}
