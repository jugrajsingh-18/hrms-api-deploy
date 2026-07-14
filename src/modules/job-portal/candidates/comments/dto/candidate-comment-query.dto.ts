import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class CandidateCommentQueryDto {
  @ApiPropertyOptional({
    example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d',
    description: 'Filter comments by creator user id.',
  })
  @IsOptional()
  @IsUUID('4')
  createdBy?: string;

  @ApiPropertyOptional({
    example: '2026-07-03',
    description: 'Filter comments created on this UTC date.',
  })
  @IsOptional()
  @IsDateString()
  createdAt?: string;
}
