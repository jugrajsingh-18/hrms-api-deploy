import { ApiProperty } from '@nestjs/swagger';
import { LeaveBalanceResponseDto } from './leave-balance-response.dto';
import { EmployeeBalanceSummaryResponseDto } from './employee-balance-summary-response.dto';

export class PaginatedLeaveBalanceResponseDto {
  @ApiProperty({ type: [LeaveBalanceResponseDto] })
  data: LeaveBalanceResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}

export class PaginatedEmployeeBalanceSummaryResponseDto {
  @ApiProperty({ type: [EmployeeBalanceSummaryResponseDto] })
  data: EmployeeBalanceSummaryResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}
