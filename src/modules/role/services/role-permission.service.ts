import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { AuditAction } from '../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../audit-log/services/audit-log.service';
import {
  getPermissionMapError,
  mergePermissionMaps,
  normalizePermissionMap,
  parsePermissionMap,
  PermissionMap,
  toPermissionKeys,
} from '../domain/permission-map';
import {
  ReplaceUserRolesDto,
  RoleAssignmentResponseDto,
  UserEffectivePermissionsResponseDto,
  UserRoleAssignmentsResponseDto,
  UserRoleAssignmentInputDto,
} from '../dto/role-assignment.dto';
import {
  ReplaceRoleAssignmentInput,
  RoleAssignmentRecord,
  RoleUserPermissionRepository,
} from '../infrastructure/repositories/role-user-permission.repository';
import { RoleMapper } from '../mapper/role.mapper';

@Injectable()
export class RolePermissionService {
  constructor(
    private readonly roleUserPermissionRepository: RoleUserPermissionRepository,
    private readonly auditLogService: AuditLogService,
  ) {}

  async getUserRoleAssignments(
    userId: string,
  ): Promise<UserRoleAssignmentsResponseDto> {
    await this.ensureUserExists(userId);
    const records = await this.roleUserPermissionRepository.findByUserId(userId);
    return {
      userId,
      assignments: records.map((record) => this.toAssignmentResponse(record)),
    };
  }

  async replaceUserRoleAssignments(
    userId: string,
    dto: ReplaceUserRolesDto,
    actor: AuditActor,
  ): Promise<UserRoleAssignmentsResponseDto> {
    await this.ensureUserExists(userId);
    const before = await this.getUserRoleAssignments(userId);

    await this.applyUserRoleAssignments(
      userId,
      dto.assignments,
      actor.id,
    );

    const after = await this.getUserRoleAssignments(userId);
    await this.auditLogService.recordChange({
      actor,
      module: 'user_management',
      entityType: 'user_role_permission',
      entityId: userId,
      action: AuditAction.UPDATE,
      before,
      after,
    });

    return after;
  }

  async getEffectivePermissions(
    userId: string,
  ): Promise<UserEffectivePermissionsResponseDto> {
    await this.ensureUserExists(userId);
    const permissions = await this.resolveEffectivePermissionMap(userId);
    return {
      userId,
      permissions,
      permissionKeys: toPermissionKeys(permissions),
    };
  }

  async getEffectivePermissionKeys(userId: string): Promise<string[]> {
    return toPermissionKeys(await this.resolveEffectivePermissionMap(userId));
  }

  async getRoleIdsForUser(userId: string): Promise<string[]> {
    return this.roleUserPermissionRepository.findRoleIdsByUserId(userId);
  }

  async applyUserRoleAssignments(
    userId: string,
    assignments: UserRoleAssignmentInputDto[],
    actorId: string,
    manager?: EntityManager,
  ): Promise<void> {
    this.ensureAssignmentsAreUnique(assignments);
    const normalizedAssignments = await this.normalizeAssignments(assignments);
    await this.roleUserPermissionRepository.replaceUserAssignments(
      userId,
      normalizedAssignments,
      actorId,
      manager,
    );
  }

  private async resolveEffectivePermissionMap(
    userId: string,
  ): Promise<PermissionMap> {
    const records = await this.roleUserPermissionRepository.findByUserId(userId);
    return mergePermissionMaps(
      records.map((record) =>
        parsePermissionMap(
          record.assignment.permissions ?? record.role.defaultPermissions,
        ),
      ),
    );
  }

  private async ensureUserExists(userId: string): Promise<void> {
    const userExists = await this.roleUserPermissionRepository.userExists(userId);
    if (!userExists) {
      throwAppError(ErrorCode.USER_NOT_FOUND, 'User not found', { userId });
    }
  }

  private ensureAssignmentsAreUnique(
    assignments: UserRoleAssignmentInputDto[],
  ): void {
    const roleIds = assignments.map((assignment) => assignment.roleId);
    const uniqueRoleIds = new Set(roleIds);
    if (uniqueRoleIds.size !== roleIds.length) {
      throwAppError(
        ErrorCode.USER_ROLE_ASSIGNMENT_DUPLICATE,
        'A role can only be assigned once to a user',
      );
    }
  }

  private async normalizeAssignments(
    assignments: UserRoleAssignmentInputDto[],
  ): Promise<ReplaceRoleAssignmentInput[]> {
    const roles = await this.roleUserPermissionRepository.findRolesByIds(
      assignments.map((assignment) => assignment.roleId),
    );
    const foundRoleIds = new Set(roles.map((role) => role.id));
    const missingRoleIds = assignments
      .map((assignment) => assignment.roleId)
      .filter((roleId) => !foundRoleIds.has(roleId));
    if (missingRoleIds.length) {
      throwAppError(ErrorCode.ROLE_NOT_FOUND, 'Role not found', {
        roleIds: missingRoleIds,
      });
    }

    return assignments.map((assignment) => {
      if (assignment.permissions !== undefined && assignment.permissions !== null) {
        const error = getPermissionMapError(assignment.permissions);
        if (error) {
          throwAppError(ErrorCode.INVALID_PERMISSION_MAP, error);
        }
      }

      return {
        roleId: assignment.roleId,
        permissions:
          assignment.permissions === null
            ? null
            : normalizePermissionMap(assignment.permissions),
      };
    });
  }

  private toAssignmentResponse(
    record: RoleAssignmentRecord,
  ): RoleAssignmentResponseDto {
    const role = RoleMapper.toResponse(RoleMapper.toDomain(record.role));
    const effectivePermissions =
      parsePermissionMap(
        record.assignment.permissions ?? record.role.defaultPermissions,
      ) ?? {};

    return {
      id: record.assignment.id,
      userId: record.assignment.userId,
      roleId: record.assignment.roleId,
      role,
      permissions: record.assignment.permissions
        ? (parsePermissionMap(record.assignment.permissions) ?? null)
        : null,
      effectivePermissions,
      createdAt: record.assignment.createdAt,
      updatedAt: record.assignment.updatedAt,
    };
  }
}
