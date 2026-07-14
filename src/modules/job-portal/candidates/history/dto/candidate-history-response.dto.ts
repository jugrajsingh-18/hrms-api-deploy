import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CandidateHistoryResponseDto {
  @ApiProperty({ example: '4f8bc2ed-8e07-4ad1-8604-69c72c78a1cf' })
  id: string;

  @ApiProperty({ example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32' })
  candidateId: string;

  @ApiProperty({ example: 'Status Updated' })
  action: string;

  @ApiPropertyOptional({ example: 'Screening' })
  oldValue?: string;

  @ApiPropertyOptional({ example: 'Interview' })
  newValue?: string;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  createdBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakkar' })
  createdByName?: string;

  @ApiProperty({ example: '2026-07-03T08:30:00.000Z' })
  createdAt: Date;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  updatedBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakkar' })
  updatedByName?: string;

  @ApiProperty({ example: '2026-07-03T08:30:00.000Z' })
  updatedAt: Date;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  deletedBy?: string;

  @ApiPropertyOptional({ example: '2026-07-03T08:30:00.000Z' })
  deletedAt?: Date;
}

export class CandidateHistorySuccessResponseDto {
  @ApiProperty({ example: 'Candidate history event retrieved successfully' })
  message: string;

  @ApiProperty({ type: () => CandidateHistoryResponseDto })
  data: CandidateHistoryResponseDto;
}

export class CandidateHistoryListSuccessResponseDto {
  @ApiProperty({ example: 'Candidate history events retrieved successfully' })
  message: string;

  @ApiProperty({ type: () => [CandidateHistoryResponseDto] })
  data: CandidateHistoryResponseDto[];
}
