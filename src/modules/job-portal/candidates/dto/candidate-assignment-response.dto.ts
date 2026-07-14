import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CandidateAssignmentResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440010' })
  candidateId: string;

  @ApiPropertyOptional({ example: 'Jack' })
  candidateName?: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  boardId: string;

  @ApiPropertyOptional({ example: 'Mobile Development Manager' })
  boardName?: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440001' })
  userId: string;

  @ApiPropertyOptional({ example: 'Ashok Patel' })
  userName?: string;

  @ApiProperty({ example: '2026-06-29T12:00:00.000Z' })
  assignedAt: Date;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440099' })
  assignedBy: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  assignedByName?: string;
}

export class SkippedCandidateAssignmentResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440001' })
  userId: string;

  @ApiPropertyOptional({ example: 'Ashok Patel' })
  userName?: string;

  @ApiProperty({
    example: 'Assignment already exists for this candidate, board, and user',
  })
  reason: string;
}

export class AssignCandidateAssigneesDataDto {
  @ApiProperty({ type: [CandidateAssignmentResponseDto] })
  assigned: CandidateAssignmentResponseDto[];

  @ApiPropertyOptional({ type: [SkippedCandidateAssignmentResponseDto] })
  skipped?: SkippedCandidateAssignmentResponseDto[];
}

export class CandidateAssignmentSuccessResponseDto {
  @ApiProperty({ example: 'Candidate assignees processed successfully' })
  message: string;

  @ApiProperty({ type: AssignCandidateAssigneesDataDto })
  data: AssignCandidateAssigneesDataDto;
}

export class UpdateCandidateAssigneesDataDto {
  @ApiProperty({ type: [CandidateAssignmentResponseDto] })
  assignments: CandidateAssignmentResponseDto[];
}

export class UpdateCandidateAssigneesSuccessResponseDto {
  @ApiProperty({ example: 'Candidate assignees updated successfully' })
  message: string;

  @ApiProperty({ type: UpdateCandidateAssigneesDataDto })
  data: UpdateCandidateAssigneesDataDto;
}
