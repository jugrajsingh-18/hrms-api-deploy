import { ApiProperty } from '@nestjs/swagger';
import { LeaveTypeResponseDto } from './leave-type-response.dto';

export class PaginatedLeaveTypeResponseDto {
  @ApiProperty({ type: [LeaveTypeResponseDto] })
  data: LeaveTypeResponseDto[];

  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}
