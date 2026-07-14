import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';
import { PermissionMap } from '../domain/permission-map';
import { IsPermissionMap } from '../validators/is-permission-map.validator';

export class UpdateRolePermissionsDto {
  @ApiProperty({
    type: Object,
    description:
      'New role defaultPermissions. Applied to the role and forced onto all users assigned this role (clears per-user overrides).',
    example: {
      leave_management: {
        status: true,
        permissions: {
          leave_type: {
            read: true,
            create: true,
            update: true,
            delete: false,
          },
        },
      },
    },
  })
  @IsObject()
  @IsPermissionMap()
  defaultPermissions: PermissionMap;
}
