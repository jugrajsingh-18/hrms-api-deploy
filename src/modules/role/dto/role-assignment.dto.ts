import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsUUID,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PermissionMap } from '../domain/permission-map';
import { IsPermissionMap } from '../validators/is-permission-map.validator';
import { RoleResponseDto } from './role-response.dto';

export class UserRoleAssignmentInputDto {
  @ApiProperty()
  @IsUUID('4')
  roleId: string;

  @ApiPropertyOptional({
    nullable: true,
    type: Object,
    example: {
      people: {
        status: true,
        permissions: {
          employees: { read: true, update: true, create: false },
        },
      },
    },
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsPermissionMap()
  permissions?: PermissionMap | null;
}

export class ReplaceUserRolesDto {
  @ApiProperty({ type: [UserRoleAssignmentInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserRoleAssignmentInputDto)
  assignments: UserRoleAssignmentInputDto[];
}

export class RoleAssignmentResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  roleId: string;

  @ApiProperty({ type: RoleResponseDto })
  role: RoleResponseDto;

  @ApiPropertyOptional({ nullable: true, type: Object })
  permissions?: PermissionMap | null;

  @ApiProperty({ type: Object })
  effectivePermissions: PermissionMap;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class UserRoleAssignmentsResponseDto {
  @ApiProperty()
  userId: string;

  @ApiProperty({ type: [RoleAssignmentResponseDto] })
  assignments: RoleAssignmentResponseDto[];
}

export class UserEffectivePermissionsResponseDto {
  @ApiProperty()
  userId: string;

  @ApiProperty({ type: Object })
  permissions: PermissionMap;

  @ApiProperty({ type: [String] })
  permissionKeys: string[];
}
