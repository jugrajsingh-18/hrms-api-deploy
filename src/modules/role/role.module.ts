import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { UserEntity } from '../user/infrastructure/entities/user.entity';
import { RoleController } from './controllers/role.controller';
import { RoleUserPermissionEntity } from './infrastructure/entities/role-user-permission.entity';
import { RoleEntity } from './infrastructure/entities/role.entity';
import { RoleUserPermissionRepository } from './infrastructure/repositories/role-user-permission.repository';
import { RoleRepository } from './infrastructure/repositories/role.repository';
import { PermissionTemplateService } from './services/permission-template.service';
import { RolePermissionService } from './services/role-permission.service';
import { RoleService } from './services/role.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([RoleEntity, RoleUserPermissionEntity, UserEntity]),
    forwardRef(() => AuditLogModule),
  ],
  controllers: [RoleController],
  providers: [
    RoleService,
    RolePermissionService,
    PermissionTemplateService,
    RoleRepository,
    RoleUserPermissionRepository,
    PermissionsGuard,
    SuperAdminGuard,
  ],
  exports: [
    RoleService,
    RolePermissionService,
    PermissionTemplateService,
    PermissionsGuard,
    SuperAdminGuard,
  ],
})
export class RoleModule {}
