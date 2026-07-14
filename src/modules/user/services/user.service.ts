import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { AuditAction } from '../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../audit-log/services/audit-log.service';
import { RolePermissionService } from '../../role/services/role-permission.service';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { UserQueryDto } from '../dto/user-query.dto';
import { UserListResponseDto, UserResponseDto } from '../dto/user-response.dto';
import { UserMapper } from '../mapper/user.mapper';
import { UserRepository } from '../infrastructure/repositories/user.repository';
import { UserDomain } from '../domain/user.domain';
import { EntityManager } from 'typeorm';

export type UserNameLookup = {
  id: string;
  fullName: string;
};

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly auditLogService: AuditLogService,
    private readonly rolePermissionService: RolePermissionService,
  ) {}

  async create(
    createUserDto: CreateUserDto,
    actor?: AuditActor,
  ): Promise<UserResponseDto> {
    await this.ensureWorkEmailIsAvailable(createUserDto.workEmail);
    const { roleAssignments, ...userFields } = createUserDto;

    const savedEntity = await this.userRepository.runInTransaction(
      async (manager) => {
        const suppliedEmployeeCode = createUserDto.employeeCode?.trim();
        const employeeCode =
          suppliedEmployeeCode && suppliedEmployeeCode.length > 0
            ? suppliedEmployeeCode
            : await this.generateEmployeeCode(manager);

        await this.ensureEmployeeCodeIsAvailable(employeeCode);
        userFields.employeeCode = employeeCode;

        const passwordHash = await bcrypt.hash(createUserDto.password, 12);
        const domain = UserMapper.fromDto(userFields, passwordHash);
        domain.createdBy = actor?.id;
        const entity = UserMapper.toEntity(domain);
        const createdUser = await this.userRepository.create(entity, manager);

        if (roleAssignments?.length && createdUser.id && actor) {
          await this.rolePermissionService.applyUserRoleAssignments(
            createdUser.id,
            roleAssignments,
            actor.id,
            manager,
          );
        }

        return createdUser;
      },
    );

    const response = await this.toResponseWithRoles(
      UserMapper.toDomain(savedEntity),
    );
    await this.auditLogService.recordChange({
      actor,
      module: 'user_management',
      entityType: 'user',
      entityId: response.id,
      action: AuditAction.CREATE,
      after: response,
    });

    return response;
  }

  async findAll(query: UserQueryDto): Promise<UserListResponseDto> {
    const { entities, total } = await this.userRepository.findAll(query);
    return {
      items: await Promise.all(
        entities.map((entity) =>
          this.toResponseWithRoles(UserMapper.toDomain(entity)),
        ),
      ),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async findNamesByIds(userIds: string[]): Promise<UserNameLookup[]> {
    const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
    const entities =
      await this.userRepository.findByIdsIncludingDeleted(uniqueUserIds);

    return entities.map((entity) => {
      const user = UserMapper.toDomain(entity);
      return {
        id: entity.id,
        fullName: user.getFullName(),
      };
    });
  }

  async findById(id: string): Promise<UserResponseDto> {
    const user = await this.findDomainByIdOrThrow(id);
    return this.toResponseWithRoles(user);
  }

  async findMe(id: string): Promise<UserResponseDto> {
    const user = await this.findDomainByIdOrThrow(id);
    return this.toResponseWithRoles(user, true);
  }

  async findDisplayNamesByIds(ids: string[]): Promise<Record<string, string>> {
    const users = await this.userRepository.findByIds(ids);

    return users.reduce<Record<string, string>>((acc, entity) => {
      const domain = UserMapper.toDomain(entity);
      acc[domain.id ?? entity.id] =
        domain.getFullName() ||
        domain.workEmail ||
        domain.username ||
        entity.id;
      return acc;
    }, {});
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
    actor: AuditActor,
  ): Promise<UserResponseDto> {
    const existingUser = await this.findDomainByIdOrThrow(id);

    if (updateUserDto.workEmail) {
      await this.ensureWorkEmailIsAvailable(updateUserDto.workEmail, id);
    }
    if (updateUserDto.employeeCode) {
      await this.ensureEmployeeCodeIsAvailable(updateUserDto.employeeCode, id);
    }

    const { roleAssignments, ...userFields } = updateUserDto;
    const passwordHash = updateUserDto.password
      ? await bcrypt.hash(updateUserDto.password, 12)
      : undefined;
    const updateEntity = UserMapper.toUpdateEntity(
      userFields,
      passwordHash,
      actor.id,
    );

    await this.userRepository.runInTransaction(async (manager) => {
      await this.userRepository.update(id, updateEntity, manager);

      if (roleAssignments !== undefined) {
        await this.rolePermissionService.applyUserRoleAssignments(
          id,
          roleAssignments,
          actor.id,
          manager,
        );
      }
    });

    const updatedUser = await this.findDomainByIdOrThrow(id);
    const response = await this.toResponseWithRoles(updatedUser);
    const before = await this.toResponseWithRoles(existingUser);
    await this.auditLogService.recordChange({
      actor,
      module: 'user_management',
      entityType: 'user',
      entityId: id,
      action: AuditAction.UPDATE,
      before,
      after: response,
    });

    return response;
  }

  async delete(id: string, actor: AuditActor): Promise<void> {
    const user = await this.findDomainByIdOrThrow(id);
    if (user.isSuperAdmin) {
      throwAppError(
        ErrorCode.SUPER_ADMIN_CANNOT_BE_DELETED,
        'Super admin cannot be deleted',
        { userId: id },
      );
    }

    await this.userRepository.softDelete(id, actor.id);
    await this.auditLogService.recordChange({
      actor,
      module: 'user_management',
      entityType: 'user',
      entityId: id,
      action: AuditAction.DELETE,
      before: await this.toResponseWithRoles(user),
    });
  }

  async findDomainByIdOrThrow(id: string): Promise<UserDomain> {
    const entity = await this.userRepository.findById(id);
    if (!entity) {
      throwAppError(ErrorCode.USER_NOT_FOUND, 'User not found', { userId: id });
    }

    return UserMapper.toDomain(entity);
  }

  async findByWorkEmail(workEmail: string): Promise<UserDomain | null> {
    const entity =
      await this.userRepository.findByWorkEmailWithPassword(workEmail);
    return entity ? UserMapper.toDomain(entity) : null;
  }

  async findSuperAdmin(): Promise<UserResponseDto | null> {
    const entity = await this.userRepository.findSuperAdmin();
    return entity ? UserMapper.toResponse(UserMapper.toDomain(entity)) : null;
  }

  async updateLastLoginAt(userId: string, loginAt: Date): Promise<void> {
    await this.userRepository.updateLastLoginAt(userId, loginAt);
  }

  async toResponseWithRoles(
    user: UserDomain,
    includeManagerName = false,
  ): Promise<UserResponseDto> {
    const response = UserMapper.toResponse(user);
    if (!user.id) {
      return response;
    }

    const roleAssignments =
      await this.rolePermissionService.getUserRoleAssignments(user.id);
    response.roleIds = roleAssignments.assignments.map(
      (assignment) => assignment.roleId,
    );
    response.roleAssignments = roleAssignments.assignments;
    if (includeManagerName && user.managerId) {
      const managerEntity = await this.userRepository.findById(user.managerId);

      if (managerEntity) {
        response.managerName = UserMapper.toDomain(managerEntity).getFullName();
      }
    }
    return response;
  }

  private async ensureWorkEmailIsAvailable(
    workEmail: string,
    currentUserId?: string,
  ): Promise<void> {
    const existingUser =
      await this.userRepository.findByWorkEmailIncludingDeleted(workEmail);
    if (existingUser && existingUser.id !== currentUserId) {
      throwAppError(
        ErrorCode.USER_WORK_EMAIL_ALREADY_EXISTS,
        'A user with this work email already exists',
        { workEmail },
      );
    }
  }

  private async ensureEmployeeCodeIsAvailable(
    employeeCode: string,
    currentUserId?: string,
  ): Promise<void> {
    const existingUser =
      await this.userRepository.findByEmployeeCodeIncludingDeleted(
        employeeCode,
      );
    if (existingUser && existingUser.id !== currentUserId) {
      throwAppError(
        ErrorCode.USER_EMPLOYEE_CODE_ALREADY_EXISTS,
        'A user with this employee code already exists',
        { employeeCode },
      );
    }
  }

  private async generateEmployeeCode(manager: EntityManager): Promise<string> {
    await this.userRepository.lockEmployeeCodeGeneration(manager);

    const lastCode =
      await this.userRepository.findLastNumericEmployeeCode(manager);
    if (!lastCode) {
      return '001';
    }

    const nextNumber = Number.parseInt(lastCode, 10) + 1;
    if (!Number.isFinite(nextNumber)) {
      throwAppError(
        ErrorCode.BAD_REQUEST,
        'Unable to generate employee code from existing records.',
      );
    }

    const minWidth = 3;
    const width = Math.max(minWidth, lastCode.length);
    return nextNumber.toString().padStart(width, '0');
  }
}
