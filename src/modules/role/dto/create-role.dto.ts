import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, Length } from 'class-validator';
import { PermissionMap } from '../domain/permission-map';
import { IsPermissionMap } from '../validators/is-permission-map.validator';

export class CreateRoleDto {
  @ApiProperty({ example: 'HR Manager' })
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiPropertyOptional({ example: 'Manages HR operations and employee data' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 'hr_manager' })
  @IsString()
  @Length(1, 100)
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
          roles: {
            read: true,
            create: false,
            update: false,
            delete: false,
          },
        },
      },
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
  @IsOptional()
  @IsObject()
  @IsPermissionMap()
  defaultPermissions?: PermissionMap;
}
