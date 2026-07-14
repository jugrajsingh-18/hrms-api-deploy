import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { LeaveManagementPermissions } from '../../../common/permissions/leave-management.permissions';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { RolePermissionService } from '../../role/services/role-permission.service';
import { UserEntity } from '../../user/infrastructure/entities/user.entity';

export type LeaveTypeAccessScope = {
  accessibleUserIds: string[] | 'all';
};

@Injectable()
export class LeaveTypeAccessService {
  constructor(
    private readonly rolePermissionService: RolePermissionService,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async resolveAccessScope(
    actor: AuthenticatedUser,
  ): Promise<LeaveTypeAccessScope> {
    if (actor.isSuperAdmin) {
      return { accessibleUserIds: 'all' };
    }

    const permissions =
      await this.rolePermissionService.getEffectivePermissionKeys(actor.id);
    const permissionSet = new Set(permissions);

    if (
      permissionSet.has(LeaveManagementPermissions.LEAVE_BALANCE_READ_ALL) ||
      permissionSet.has(LeaveManagementPermissions.LEAVE_APPLICATION_READ_ALL)
    ) {
      return { accessibleUserIds: 'all' };
    }

    const accessibleUserIds = new Set<string>([actor.id]);

    if (
      permissionSet.has(LeaveManagementPermissions.LEAVE_BALANCE_READ_TEAM) ||
      permissionSet.has(LeaveManagementPermissions.LEAVE_APPLICATION_READ_TEAM)
    ) {
      const directReports = await this.userRepository
        .createQueryBuilder('user')
        .select('user.id', 'id')
        .where('user.manager_id = :managerId', { managerId: actor.id })
        .andWhere('user.deleted_at IS NULL')
        .getRawMany<{ id: string }>();

      directReports.forEach((report) => accessibleUserIds.add(report.id));
    }

    return {
      accessibleUserIds: [...accessibleUserIds],
    };
  }

  async assertCanAccessUser(
    actor: AuthenticatedUser,
    targetUserId: string,
  ): Promise<void> {
    const scope = await this.resolveAccessScope(actor);

    if (scope.accessibleUserIds === 'all') {
      return;
    }

    if (!scope.accessibleUserIds.includes(targetUserId)) {
      throwAppError(ErrorCode.PERMISSION_DENIED, 'Permission denied', {
        targetUserId,
      });
    }
  }
}
