import { ApiProperty } from '@nestjs/swagger';
import { PermissionMap } from '../domain/permission-map';

export class PermissionTemplateResponseDto {
  @ApiProperty({ example: 'default' })
  key: string;

  @ApiProperty({
    type: Object,
    example: {
      user_management: {
        status: false,
        permissions: {
          users: {
            read: false,
            create: false,
            update: false,
            delete: false,
          },
          roles: {
            read: false,
            create: false,
            update: false,
            delete: false,
          },
        },
      },
      leave_management: {
        status: false,
        permissions: {
          leave_type: {
            read: false,
            create: false,
            update: false,
            delete: false,
          },
        },
      },
    },
  })
  template: PermissionMap;
}
