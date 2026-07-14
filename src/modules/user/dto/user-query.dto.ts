import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  // Max,
  // Min,
} from 'class-validator';

export enum UserSortBy {
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
  FIRST_NAME = 'firstName',
  LAST_NAME = 'lastName',
  WORK_EMAIL = 'workEmail',
  EMPLOYEE_CODE = 'employeeCode',
  EMPLOYMENT_STATUS = 'employmentStatus',
  JOINING_DATE = 'joiningDate',
  LAST_LOGIN_AT = 'lastLoginAt',
}

export enum UserSortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

const toBoolean = (value: unknown): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class UserQueryDto {
  @ApiPropertyOptional({
    description:
      'Searches first name, last name, work email, username, and employee code',
    example: 'alex',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 'active' })
  @IsOptional()
  @IsString()
  employmentStatus?: string;

  @ApiPropertyOptional({ example: 'full_time' })
  @IsOptional()
  @IsString()
  employmentType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  designationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  managerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  roleId?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  isSuperAdmin?: boolean;

  @ApiPropertyOptional({ enum: UserSortBy, default: UserSortBy.CREATED_AT })
  @IsOptional()
  @IsEnum(UserSortBy)
  sortBy = UserSortBy.CREATED_AT;

  @ApiPropertyOptional({ enum: UserSortOrder, default: UserSortOrder.DESC })
  @IsOptional()
  @IsEnum(UserSortOrder)
  sortOrder = UserSortOrder.DESC;

@ApiPropertyOptional({
  type: Number,
  default: 50,
  minimum: 1,
  maximum: 100,
})
@Type(() => Number)
@IsInt()
limit: number = 50;

@ApiPropertyOptional({
  type: Number,
  default: 0,
  minimum: 0,
})
@Type(() => Number)
@IsInt()
offset: number = 0;
}
