import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CandidateResponseDto } from './candidate-response.dto';

export class CandidateListResponseDto {
  @ApiProperty({ type: [CandidateResponseDto] })
  items: CandidateResponseDto[];

  @ApiProperty({ example: 25 })
  total: number;

  @ApiPropertyOptional({ example: 25, description: 'Total matching candidates for the requested board when boardId filter is applied.' })
  candidateCountForBoard?: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}
