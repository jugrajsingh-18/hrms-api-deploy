import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LeaveApplicationEmployeeResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  fullName: string;

  @ApiPropertyOptional()
  employeeCode?: string;

  @ApiPropertyOptional()
  workEmail?: string;

  @ApiPropertyOptional()
  departmentId?: string;
}

export class LeaveApplicationLeaveTypeResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;

  @ApiPropertyOptional()
  colorHex?: string;
}

export class LeaveApplicationPolicyResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  isPaid: boolean;

  @ApiProperty({ type: [Object] })
  leavePolicyRules: Record<string, unknown>[];

  @ApiPropertyOptional({ type: Object, nullable: true })
  leaveEligibilityRules?: Record<string, unknown> | null;
}

export class LeaveApplicationReviewerResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  fullName: string;

  @ApiPropertyOptional()
  employeeCode?: string;
}

export class LeaveApplicationResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  leavePolicyId: string;

  @ApiProperty()
  fromDate: string;

  @ApiProperty()
  toDate: string;

  @ApiProperty()
  isHalfDay: boolean;

  @ApiPropertyOptional({ enum: ['first_half', 'second_half'] })
  halfDayType?: 'first_half' | 'second_half';

  @ApiProperty()
  numberOfDays: number;

  @ApiProperty()
  reason: string;

  @ApiPropertyOptional()
  documentUrl?: string;

  @ApiProperty({ enum: ['pending', 'approved', 'rejected', 'cancelled'] })
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';

  @ApiProperty({ type: Object })
  leavePolicySnapshot: Record<string, unknown>;

  @ApiPropertyOptional()
  reviewedBy?: string;

  @ApiPropertyOptional()
  reviewedAt?: Date;

  @ApiPropertyOptional()
  reviewerComments?: string;

  @ApiPropertyOptional()
  cancellationReason?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional()
  updatedAt?: Date;

  @ApiPropertyOptional({ type: LeaveApplicationEmployeeResponseDto })
  employee?: LeaveApplicationEmployeeResponseDto;

  @ApiPropertyOptional({ type: LeaveApplicationLeaveTypeResponseDto })
  leaveType?: LeaveApplicationLeaveTypeResponseDto;

  @ApiPropertyOptional({ type: LeaveApplicationPolicyResponseDto })
  leavePolicy?: LeaveApplicationPolicyResponseDto;

  @ApiPropertyOptional({ type: LeaveApplicationReviewerResponseDto })
  reviewer?: LeaveApplicationReviewerResponseDto;
}
