import { ApiProperty } from '@nestjs/swagger';
import { LeavePolicyResponseDto } from './leave-policy-response.dto';

export class PaginatedLeavePolicyResponseDto {
  @ApiProperty({ type: [LeavePolicyResponseDto] })
  data: LeavePolicyResponseDto[];

  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}
