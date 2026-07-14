import { ApiProperty } from '@nestjs/swagger';
import { AssignCandidateAssigneesDataDto } from './candidate-assignment-response.dto';
import { CandidateSecureAccessResponseDto } from './candidate-secure-access-response.dto';
import { CandidateListResponseDto } from './candidate-list-response.dto';
import { CandidateDetailResponseDto } from './candidate-detail-response.dto';
import { CandidateResponseDto } from './candidate-response.dto';

export class CandidateSuccessResponseDto {
  @ApiProperty({ example: 'Candidate created successfully' })
  message: string;

  @ApiProperty({ type: () => CandidateResponseDto })
  data: CandidateResponseDto;
}

export class CandidateListSuccessResponseDto {
  @ApiProperty({ example: 'Candidates retrieved successfully' })
  message: string;

  @ApiProperty({ type: () => CandidateListResponseDto })
  data: CandidateListResponseDto;
}

export class CandidateDetailSuccessResponseDto {
  @ApiProperty({ example: 'Candidate retrieved successfully' })
  message: string;

  @ApiProperty({ type: () => CandidateDetailResponseDto })
  data: CandidateDetailResponseDto;
}

export class CandidateDeleteSuccessResponseDto {
  @ApiProperty({ example: 'Candidate deleted successfully' })
  message: string;

  @ApiProperty({
    example: null,
    nullable: true,
    type: 'object',
    additionalProperties: false,
  })
  data: null;
}

export class CandidateAssignmentBatchSuccessResponseDto {
  @ApiProperty({ example: 'Candidate assignees processed successfully' })
  message: string;

  @ApiProperty({ type: () => AssignCandidateAssigneesDataDto })
  data: AssignCandidateAssigneesDataDto;
}

export class CandidateSecureAccessSuccessResponseDto {
  @ApiProperty({ example: 'Candidate secure access granted successfully' })
  message: string;

  @ApiProperty({ type: () => [CandidateSecureAccessResponseDto] })
  data: CandidateSecureAccessResponseDto[];
}
