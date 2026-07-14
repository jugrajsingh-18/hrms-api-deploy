import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { throwAppError } from '../errors/app-error';
import { ErrorCode } from '../errors/error-code.enum';

type RequestWithUser = {
  user?: {
    isSuperAdmin?: boolean;
  };
};

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (request.user?.isSuperAdmin) {
      return true;
    }

    throwAppError(
      ErrorCode.SUPER_ADMIN_ACCESS_REQUIRED,
      'Super admin access is required',
    );
  }
}
