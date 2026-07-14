import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { throwAppError } from '../errors/app-error';
import { ErrorCode } from '../errors/error-code.enum';
import { RolePermissionService } from '../../modules/role/services/role-permission.service';

type RequestWithUser = {
  user?: {
    id?: string;
    isSuperAdmin?: boolean;
  };
};

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rolePermissionService: RolePermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (request.user?.isSuperAdmin) {
      return true;
    }

    const userId = request.user?.id;
    if (!userId) {
      throwAppError(ErrorCode.PERMISSION_DENIED, 'Permission denied');
    }

    const effectivePermissionKeys =
      await this.rolePermissionService.getEffectivePermissionKeys(userId);
    const effectivePermissions = new Set(effectivePermissionKeys);
    const hasAllPermissions = requiredPermissions.every((permission) =>
      effectivePermissions.has(permission),
    );

    if (!hasAllPermissions) {
      throwAppError(ErrorCode.PERMISSION_DENIED, 'Permission denied', {
        requiredPermissions,
      });
    }

    return true;
  }
}
