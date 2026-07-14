import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LeaveBalanceEmployeeDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  fullName: string;

  @ApiPropertyOptional()
  employeeCode?: string;

  @ApiPropertyOptional()
  departmentId?: string;
}

export class LeaveBalanceLeaveTypeDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;

  @ApiPropertyOptional()
  colorHex?: string;
}

export class LeaveBalancePolicyDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  leaveTypeId: string;
}

export class LeaveBalanceResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  leavePolicyId: string;

  @ApiProperty()
  year: number;

  @ApiProperty()
  allocatedDays: number;

  @ApiProperty()
  carryForwardDays: number;

  @ApiProperty()
  usedDays: number;

  @ApiProperty()
  remainingDays: number;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional()
  updatedAt?: Date;

  @ApiPropertyOptional()
  createdBy?: string;

  @ApiPropertyOptional()
  updatedBy?: string;

  @ApiPropertyOptional({ type: LeaveBalanceEmployeeDto })
  employee?: LeaveBalanceEmployeeDto;

  @ApiPropertyOptional({ type: LeaveBalanceLeaveTypeDto })
  leaveType?: LeaveBalanceLeaveTypeDto;

  @ApiPropertyOptional({ type: LeaveBalancePolicyDto })
  leavePolicy?: LeaveBalancePolicyDto;
}
