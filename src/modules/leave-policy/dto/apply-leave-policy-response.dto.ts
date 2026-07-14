import { ApiProperty } from '@nestjs/swagger';

export class ApplyLeavePolicySkippedEmployeeDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  userId: string;

  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  leaveBalanceId: string;

  @ApiProperty({ example: 'Employee does not satisfy leave eligibility rules' })
  reason: string;
}

export class ApplyLeavePolicyResponseDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  leavePolicyId: string;

  @ApiProperty({ example: 2026 })
  year: number;

  @ApiProperty({
    example: 312,
    description: 'Employees with an existing balance for this policy and year',
  })
  totalAssigned: number;

  @ApiProperty({ example: 308 })
  updated: number;

  @ApiProperty({ example: 4 })
  skipped: number;

  @ApiProperty({ type: [ApplyLeavePolicySkippedEmployeeDto] })
  skippedEmployees: ApplyLeavePolicySkippedEmployeeDto[];

  @ApiProperty({
    example:
      'Applied policy rules to 308 of 312 assigned employees for year 2026.',
  })
  message: string;
}
