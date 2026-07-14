import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EmployeeBalanceSummaryResponseDto {
  @ApiProperty()
  userId: string;

  @ApiProperty()
  fullName: string;

  @ApiPropertyOptional()
  employeeCode?: string;

  @ApiPropertyOptional()
  departmentId?: string;

  @ApiProperty()
  year: number;

  @ApiProperty()
  totalRemainingDays: number;

  @ApiProperty()
  leaveTypeCount: number;
}
