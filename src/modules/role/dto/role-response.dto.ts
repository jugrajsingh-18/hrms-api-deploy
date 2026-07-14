import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PermissionMap } from '../domain/permission-map';

export class RoleResponseDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  id: string;

  @ApiProperty({ example: 'HR Manager' })
  name: string;

  @ApiPropertyOptional({ example: 'Manages HR operations and employee data' })
  description?: string;

  @ApiProperty({ example: 'hr_manager' })
  identifier: string;

  @ApiPropertyOptional({
    type: Object,
    example: {
      user_management: {
        status: true,
        permissions: {
          users: {
            read: true,
            create: true,
            update: true,
            delete: false,
          },
        },
      },
    },
  })
  defaultPermissions?: PermissionMap;
}

export class RoleListResponseDto {
  @ApiProperty({ type: [RoleResponseDto] })
  items: RoleResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  offset: number;
}

export class UpdateRoleResponseDto extends RoleResponseDto {
  @ApiPropertyOptional({
    description:
      'Number of user role assignments whose permission overrides were cleared to inherit this role template.',
    example: 3,
  })
  usersOverridden?: number;
}
