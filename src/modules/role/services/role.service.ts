import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { AuditAction } from '../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../audit-log/services/audit-log.service';
import { RoleDomain } from '../domain/role.domain';
import {
  getPermissionMapError,
  normalizePermissionMap,
  PermissionMap,
} from '../domain/permission-map';
import { CreateRoleDto } from '../dto/create-role.dto';
import { RoleQueryDto } from '../dto/role-query.dto';
import {
  RoleListResponseDto,
  RoleResponseDto,
  UpdateRoleResponseDto,
} from '../dto/role-response.dto';
import { UpdateRoleDto } from '../dto/update-role.dto';
import { UpdateRolePermissionsDto } from '../dto/update-role-permissions.dto';
import { RoleEntity } from '../infrastructure/entities/role.entity';
import { RoleUserPermissionRepository } from '../infrastructure/repositories/role-user-permission.repository';
import { RoleRepository } from '../infrastructure/repositories/role.repository';
import { RoleMapper } from '../mapper/role.mapper';

@Injectable()
export class RoleService {
  constructor(
    private readonly roleRepository: RoleRepository,
    private readonly roleUserPermissionRepository: RoleUserPermissionRepository,
    private readonly auditLogService: AuditLogService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async create(
    createRoleDto: CreateRoleDto,
    actor?: AuditActor,
  ): Promise<RoleResponseDto> {
    await this.ensureNameIsAvailable(createRoleDto.name);
    await this.ensureIdentifierIsAvailable(createRoleDto.identifier);

    const role = RoleMapper.fromDto({
      ...createRoleDto,
      defaultPermissions: this.normalizePermissionsOrThrow(
        createRoleDto.defaultPermissions,
      ),
    });
    const savedRole = await this.roleRepository.create(RoleMapper.toEntity(role));

    const response = RoleMapper.toResponse(RoleMapper.toDomain(savedRole));
    await this.auditLogService.recordChange({
      actor,
      module: 'user_management',
      entityType: 'role',
      entityId: response.id,
      action: AuditAction.CREATE,
      after: response,
    });

    return response;
  }

  async findAll(query: RoleQueryDto): Promise<RoleListResponseDto> {
    const { entities, total } = await this.roleRepository.findAll(query);
    return {
      items: entities.map((entity) =>
        RoleMapper.toResponse(RoleMapper.toDomain(entity)),
      ),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async findById(id: string): Promise<RoleResponseDto> {
    const role = await this.findDomainByIdOrThrow(id);
    return RoleMapper.toResponse(role);
  }

  /** Updates role fields only. Does not change existing user permission overrides. */
  async update(
    id: string,
    updateRoleDto: UpdateRoleDto,
    actor?: AuditActor,
  ): Promise<RoleResponseDto> {
    const existingRole = await this.findDomainByIdOrThrow(id);

    if (updateRoleDto.name) {
      await this.ensureNameIsAvailable(updateRoleDto.name, id);
    }
    if (updateRoleDto.identifier) {
      await this.ensureIdentifierIsAvailable(updateRoleDto.identifier, id);
    }

    const normalizedPermissions = this.normalizePermissionsOrThrow(
      updateRoleDto.defaultPermissions,
    );
    const updatePayload = RoleMapper.toUpdateEntity({
      ...updateRoleDto,
      defaultPermissions: normalizedPermissions,
    });

    if (Object.keys(updatePayload).length) {
      await this.roleRepository.update(id, updatePayload);
    }

    const updatedRole = await this.findDomainByIdOrThrow(id);
    const response = RoleMapper.toResponse(updatedRole);

    await this.auditLogService.recordChange({
      actor,
      module: 'user_management',
      entityType: 'role',
      entityId: id,
      action: AuditAction.UPDATE,
      before: RoleMapper.toResponse(existingRole),
      after: response,
    });

    return response;
  }

  /**
   * Updates the role defaultPermissions and clears per-user overrides for
   * everyone assigned this role so they inherit the new template.
   */
  async updatePermissionsAndOverrideUsers(
    id: string,
    dto: UpdateRolePermissionsDto,
    actor?: AuditActor,
  ): Promise<UpdateRoleResponseDto> {
    const existingRole = await this.findDomainByIdOrThrow(id);
    const defaultPermissions = this.normalizePermissionsOrThrow(
      dto.defaultPermissions,
    );

    if (!defaultPermissions) {
      throwAppError(
        ErrorCode.INVALID_PERMISSION_MAP,
        'defaultPermissions is required',
      );
    }

    let usersOverridden = 0;

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(RoleEntity).update(id, {
        defaultPermissions,
      });

      usersOverridden =
        await this.roleUserPermissionRepository.clearPermissionOverridesForRole(
          id,
          actor?.id,
          manager,
        );
    });

    const updatedRole = await this.findDomainByIdOrThrow(id);
    const response: UpdateRoleResponseDto = {
      ...RoleMapper.toResponse(updatedRole),
      usersOverridden,
    };

    await this.auditLogService.recordChange({
      actor,
      module: 'user_management',
      entityType: 'role',
      entityId: id,
      action: AuditAction.UPDATE,
      before: RoleMapper.toResponse(existingRole),
      after: response,
    });

    return response;
  }

  async delete(id: string, actor?: AuditActor): Promise<void> {
    const role = await this.findDomainByIdOrThrow(id);
    await this.roleRepository.delete(id);
    await this.auditLogService.recordChange({
      actor,
      module: 'user_management',
      entityType: 'role',
      entityId: id,
      action: AuditAction.DELETE,
      before: RoleMapper.toResponse(role),
    });
  }

  private async findDomainByIdOrThrow(id: string): Promise<RoleDomain> {
    const entity = await this.roleRepository.findById(id);
    if (!entity) {
      throwAppError(ErrorCode.ROLE_NOT_FOUND, 'Role not found', { roleId: id });
    }

    return RoleMapper.toDomain(entity);
  }

  private async ensureNameIsAvailable(
    name: string,
    currentRoleId?: string,
  ): Promise<void> {
    const existingRole = await this.roleRepository.findByName(name);
    if (existingRole && existingRole.id !== currentRoleId) {
      throwAppError(
        ErrorCode.ROLE_NAME_ALREADY_EXISTS,
        'A role with this name already exists',
        { name },
      );
    }
  }

  private async ensureIdentifierIsAvailable(
    identifier: string,
    currentRoleId?: string,
  ): Promise<void> {
    const existingRole =
      await this.roleRepository.findByIdentifier(identifier);
    if (existingRole && existingRole.id !== currentRoleId) {
      throwAppError(
        ErrorCode.ROLE_IDENTIFIER_ALREADY_EXISTS,
        'A role with this identifier already exists',
        { identifier },
      );
    }
  }

  private normalizePermissionsOrThrow<T>(
    permissions: T | undefined,
  ): T | undefined {
    if (permissions === undefined) return undefined;

    const error = getPermissionMapError(permissions);
    if (error) {
      throwAppError(ErrorCode.INVALID_PERMISSION_MAP, error);
    }

    return normalizePermissionMap(permissions as PermissionMap) as T;
  }
}
