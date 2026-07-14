import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CandidateCommentResponseDto {
  @ApiProperty({
    example: '4f8bc2ed-8e07-4ad1-8604-69c72c78a1cf',
  })
  id: string;

  @ApiProperty({
    example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32',
  })
  candidateId: string;

  @ApiProperty({
    example: 'Strong backend profile. Follow up after technical review.',
  })
  comment: string;

  @ApiPropertyOptional({
    example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d',
  })
  createdBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakkar' })
  createdByName?: string;

  @ApiProperty({ example: '2026-07-03T08:30:00.000Z' })
  createdAt: Date;

  @ApiPropertyOptional({
    example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d',
  })
  updatedBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakkar' })
  updatedByName?: string;

  @ApiProperty({ example: '2026-07-03T08:45:00.000Z' })
  updatedAt: Date;
}

export class CandidateCommentSuccessResponseDto {
  @ApiProperty({ example: 'Candidate comment retrieved successfully' })
  message: string;

  @ApiProperty({ type: () => CandidateCommentResponseDto })
  data: CandidateCommentResponseDto;
}

export class CandidateCommentListSuccessResponseDto {
  @ApiProperty({ example: 'Candidate comments retrieved successfully' })
  message: string;

  @ApiProperty({ type: () => [CandidateCommentResponseDto] })
  data: CandidateCommentResponseDto[];
}

export class CandidateCommentDeleteSuccessResponseDto {
  @ApiProperty({ example: 'Candidate comment deleted successfully' })
  message: string;

  @ApiProperty({
    example: null,
    nullable: true,
    type: 'object',
    additionalProperties: false,
  })
  data: null;
}
