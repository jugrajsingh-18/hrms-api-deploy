import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { RolePermissionService } from '../../modules/role/services/role-permission.service';

type RequestWithUser = {
  user?: {
    id?: string;
    isSuperAdmin?: boolean;
  };
};

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rolePermissionService: RolePermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (request.user?.isSuperAdmin) {
      return true;
    }

    const userId = request.user?.id;
    if (!userId) {
      return false;
    }

    const roleIds = await this.rolePermissionService.getRoleIdsForUser(userId);
    return requiredRoles.some((role) => roleIds.includes(role));
  }
}
