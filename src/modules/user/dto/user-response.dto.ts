import { ApiProperty } from '@nestjs/swagger';
import { RoleAssignmentResponseDto } from '../../role/dto/role-assignment.dto';

export class UserResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  workEmail: string;

  @ApiProperty({ required: false })
  username?: string;

  @ApiProperty({ required: false })
  employeeCode?: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  fullName: string;

  @ApiProperty()
  isSuperAdmin: boolean;

  @ApiProperty({ required: false })
  sourceOfHire?: string;

  @ApiProperty({ required: false })
  employmentType?: string;

  @ApiProperty({ type: [String], required: false })
  roleIds?: string[];

  @ApiProperty({ type: [RoleAssignmentResponseDto], required: false })
  roleAssignments?: RoleAssignmentResponseDto[];

  @ApiProperty({ required: false })
  employmentStatus?: string;

  @ApiProperty({ required: false })
  departmentId?: string;

  @ApiProperty({ required: false })
  designationId?: string;

  @ApiProperty({ required: false })
  managerId?: string;

  @ApiProperty({ required: false })
  managerName?: string;

  @ApiProperty({ required: false })
  joiningDate?: string;

  @ApiProperty({ required: false })
  probationEndDate?: string;

  @ApiProperty({ required: false })
  confirmationDate?: string;

  @ApiProperty({ required: false })
  lastWorkingDay?: string;

  @ApiProperty({ required: false })
  workLocation?: string;

  @ApiProperty({ required: false })
  personalEmail?: string;

  @ApiProperty({ required: false })
  personalPhone?: string;

  @ApiProperty({ required: false })
  dateOfBirth?: string;

  @ApiProperty({ required: false })
  gender?: string;

  @ApiProperty({ required: false })
  maritalStatus?: string;

  @ApiProperty({ type: Object, required: false })
  personalDetails?: Record<string, unknown>;

  @ApiProperty({ type: Object, required: false })
  workExperience?: Record<string, unknown>;

  @ApiProperty({ type: Object, required: false })
  educationDetails?: Record<string, unknown>;

  @ApiProperty({ type: Object, required: false })
  dependent?: Record<string, unknown>;

  @ApiProperty({ required: false })
  lastLoginAt?: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class UserListResponseDto {
  @ApiProperty({ type: [UserResponseDto] })
  items: UserResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  offset: number;
}
