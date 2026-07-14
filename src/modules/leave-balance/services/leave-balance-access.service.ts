import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { LeaveManagementPermissions } from '../../../common/permissions/leave-management.permissions';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { RolePermissionService } from '../../role/services/role-permission.service';
import { UserEntity } from '../../user/infrastructure/entities/user.entity';

export type LeaveBalanceAccessScope = {
  accessibleUserIds: string[] | 'all';
  canAllocate: boolean;
  canAdjust: boolean;
};

@Injectable()
export class LeaveBalanceAccessService {
  constructor(
    private readonly rolePermissionService: RolePermissionService,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async resolveAccessScope(
    actor: AuthenticatedUser,
  ): Promise<LeaveBalanceAccessScope> {
    if (actor.isSuperAdmin) {
      return { accessibleUserIds: 'all', canAllocate: true, canAdjust: true };
    }

    const permissions =
      await this.rolePermissionService.getEffectivePermissionKeys(actor.id);
    const permissionSet = new Set(permissions);

    const canAllocate = permissionSet.has(
      LeaveManagementPermissions.LEAVE_BALANCE_ALLOCATE,
    );
    const canAdjust = permissionSet.has(
      LeaveManagementPermissions.LEAVE_BALANCE_ADJUST,
    );

    if (permissionSet.has(LeaveManagementPermissions.LEAVE_BALANCE_READ_ALL)) {
      return { accessibleUserIds: 'all', canAllocate, canAdjust };
    }

    const accessibleUserIds = new Set<string>([actor.id]);

    if (permissionSet.has(LeaveManagementPermissions.LEAVE_BALANCE_READ_TEAM)) {
      const directReports = await this.userRepository
        .createQueryBuilder('user')
        .select('user.id', 'id')
        .where('user.manager_id = :managerId', { managerId: actor.id })
        .andWhere('user.deleted_at IS NULL')
        .getRawMany<{ id: string }>();

      directReports.forEach((report) => accessibleUserIds.add(report.id));
    }

    if (
      permissionSet.has(LeaveManagementPermissions.LEAVE_BALANCE_READ) ||
      permissionSet.has(LeaveManagementPermissions.LEAVE_BALANCE_READ_TEAM)
    ) {
      return {
        accessibleUserIds: [...accessibleUserIds],
        canAllocate,
        canAdjust,
      };
    }

    return {
      accessibleUserIds: [actor.id],
      canAllocate,
      canAdjust,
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

  async assertCanAllocate(actor: AuthenticatedUser): Promise<void> {
    const scope = await this.resolveAccessScope(actor);
    if (!scope.canAllocate && !actor.isSuperAdmin) {
      throwAppError(ErrorCode.PERMISSION_DENIED, 'Permission denied');
    }
  }

  async assertCanAdjust(actor: AuthenticatedUser): Promise<void> {
    const scope = await this.resolveAccessScope(actor);
    if (!scope.canAdjust && !actor.isSuperAdmin) {
      throwAppError(ErrorCode.PERMISSION_DENIED, 'Permission denied');
    }
  }
}
