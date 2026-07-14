import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { LeaveManagementPermissions } from '../../../common/permissions/leave-management.permissions';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { RolePermissionService } from '../../role/services/role-permission.service';
import { UserEntity } from '../../user/infrastructure/entities/user.entity';
import {
  canApproveLeaveApplication,
  canCancelLeaveApplication,
  canRejectLeaveApplication,
  canUpdateLeaveApplication,
  LeaveApplicationActionContext,
  LeaveApplicationActorContext,
} from '../utils/leave-application-action.util';

export type LeaveApplicationAccessScope = {
  accessibleUserIds: string[] | 'all';
};

export type LeaveApplicationActorCapabilities = LeaveApplicationActorContext;

@Injectable()
export class LeaveApplicationAccessService {
  constructor(
    private readonly rolePermissionService: RolePermissionService,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async resolveAccessScope(
    actor: AuthenticatedUser,
  ): Promise<LeaveApplicationAccessScope> {
    if (actor.isSuperAdmin) {
      return { accessibleUserIds: 'all' };
    }

    const permissions =
      await this.rolePermissionService.getEffectivePermissionKeys(actor.id);
    const permissionSet = new Set(permissions);

    if (
      permissionSet.has(LeaveManagementPermissions.LEAVE_APPLICATION_READ_ALL)
    ) {
      return { accessibleUserIds: 'all' };
    }

    const accessibleUserIds = new Set<string>([actor.id]);

    if (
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

  async resolveActorCapabilities(
    actor: AuthenticatedUser,
  ): Promise<LeaveApplicationActorCapabilities> {
    if (actor.isSuperAdmin) {
      return {
        id: actor.id,
        isSuperAdmin: true,
        canReadAll: true,
        canApprove: true,
      };
    }

    const permissions =
      await this.rolePermissionService.getEffectivePermissionKeys(actor.id);
    const permissionSet = new Set(permissions);

    return {
      id: actor.id,
      isSuperAdmin: false,
      canReadAll: permissionSet.has(
        LeaveManagementPermissions.LEAVE_APPLICATION_READ_ALL,
      ),
      canApprove: permissionSet.has(
        LeaveManagementPermissions.LEAVE_APPLICATION_APPROVE,
      ),
    };
  }

  assertCanUpdate(
    application: LeaveApplicationActionContext,
    actor: LeaveApplicationActorCapabilities,
  ): void {
    if (!canUpdateLeaveApplication(application, actor)) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_NOT_UPDATABLE,
        'Leave application cannot be updated',
        { status: application.status },
      );
    }
  }

  assertCanCancel(
    application: LeaveApplicationActionContext,
    actor: LeaveApplicationActorCapabilities,
    _todayStr: string,
  ): void {
    if (application.status === 'cancelled') {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_ALREADY_CANCELLED,
        'Leave application is already cancelled',
      );
    }

    if (!canCancelLeaveApplication(application, actor)) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_NOT_CANCELLABLE,
        'Leave application cannot be cancelled',
        { status: application.status },
      );
    }
  }

  assertCanApprove(
    application: LeaveApplicationActionContext,
    actor: LeaveApplicationActorCapabilities,
  ): void {
    if (application.status !== 'pending') {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_ALREADY_REVIEWED,
        'Leave application has already been reviewed',
        { status: application.status },
      );
    }

    if (!canApproveLeaveApplication(application, actor)) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_NOT_APPROVABLE,
        'Leave application cannot be approved',
        { status: application.status },
      );
    }
  }

  assertCanReject(
    application: LeaveApplicationActionContext,
    actor: LeaveApplicationActorCapabilities,
  ): void {
    if (application.status !== 'pending') {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_ALREADY_REVIEWED,
        'Leave application has already been reviewed',
        { status: application.status },
      );
    }

    if (!canRejectLeaveApplication(application, actor)) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_NOT_APPROVABLE,
        'Leave application cannot be rejected',
        { status: application.status },
      );
    }
  }
}
