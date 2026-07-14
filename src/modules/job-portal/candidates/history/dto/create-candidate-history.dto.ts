import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const toTrimmedString = ({ value }: { value: unknown }): string | undefined => {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
};

export class CreateCandidateHistoryDto {
  @ApiProperty({
    example: 'Status Updated',
    minLength: 1,
    maxLength: 255,
  })
  @Transform(toTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 255)
  action: string;

  @ApiPropertyOptional({
    example: 'Screening',
    description:
      'Previous display value. UUIDs are resolved to display names when possible.',
    maxLength: 5000,
  })
  @Transform(toTrimmedString)
  @IsOptional()
  @IsString()
  @Length(1, 5000)
  oldValue?: string;

  @ApiPropertyOptional({
    example: 'Interview',
    description:
      'New display value. UUIDs are resolved to display names when possible.',
    maxLength: 5000,
  })
  @Transform(toTrimmedString)
  @IsOptional()
  @IsString()
  @Length(1, 5000)
  newValue?: string;
}
