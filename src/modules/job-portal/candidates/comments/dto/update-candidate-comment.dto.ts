import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const toTrimmedString = ({ value }: { value: unknown }): string | undefined => {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
};

export class UpdateCandidateCommentDto {
  @ApiProperty({
    example: 'Updated after recruiter sync: ready for technical interview.',
    minLength: 1,
    maxLength: 5000,
  })
  @Transform(toTrimmedString)
  @IsNotEmpty()
  @IsString()
  @Length(1, 5000)
  comment: string;
}
