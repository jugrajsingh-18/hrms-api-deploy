import { ApiProperty } from '@nestjs/swagger';
import { LeaveBalanceResponseDto } from './leave-balance-response.dto';

export class AllocateUserLeaveBalancesSkippedPolicyDto {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  leavePolicyId: string;

  @ApiProperty({ example: 'Annual Leave 2026', required: false })
  leavePolicyName?: string;

  @ApiProperty({ example: 'Leave balance already exists for this policy and year' })
  reason: string;
}

export class AllocateUserLeaveBalancesResponseDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  userId: string;

  @ApiProperty({ example: 2026 })
  year: number;

  @ApiProperty({
    example: 5,
    description: 'Active policies evaluated for allocation',
  })
  totalPolicies: number;

  @ApiProperty({ example: 3 })
  allocated: number;

  @ApiProperty({ example: 2 })
  skipped: number;

  @ApiProperty({ type: [LeaveBalanceResponseDto] })
  created: LeaveBalanceResponseDto[];

  @ApiProperty({ type: [AllocateUserLeaveBalancesSkippedPolicyDto] })
  skippedPolicies: AllocateUserLeaveBalancesSkippedPolicyDto[];

  @ApiProperty({
    example:
      'Allocated 3 of 5 applicable leave policies for year 2026.',
  })
  message: string;
}
