import { ApiPropertyOptional } from '@nestjs/swagger';
import { AuditLogResponseDto } from '../../../audit-log/dto/audit-log-response.dto';
import { CandidateResponseDto } from './candidate-response.dto';

export class CandidateDetailResponseDto extends CandidateResponseDto {
  @ApiPropertyOptional({ example: 3 })
  commentsCount?: number;

  @ApiPropertyOptional({ type: () => AuditLogResponseDto })
  latestHistory?: AuditLogResponseDto;
}
