import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import {
  buildPaginatedResult,
  PaginatedResult,
} from '../../../common/dto/paginated-response.dto';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { handleModuleError } from '../../../common/utils/handle-module-error.util';
import { AuditAction } from '../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../audit-log/services/audit-log.service';
import { UserService } from '../../user/services/user.service';
import { DepartmentDomain } from '../domain/department.domain';
import { CreateDepartmentDto } from '../dto/create-department.dto';
import { DepartmentResponseDto } from '../dto/department-response.dto';
import { ListDepartmentsQueryDto } from '../dto/list-departments-query.dto';
import { UpdateDepartmentDto } from '../dto/update-department.dto';
import { DepartmentRepository } from '../infrastructure/repositories/department.repository';
import { DepartmentMapper } from '../mapper/department.mapper';

@Injectable()
export class DepartmentService {
  private readonly logger = new Logger(DepartmentService.name);

  constructor(
    private readonly departmentRepository: DepartmentRepository,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
  ) {}

  async create(
    createDepartmentDto: CreateDepartmentDto,
    actor?: AuditActor,
  ): Promise<DepartmentResponseDto> {
    try {
      await this.ensureNameIsAvailable(createDepartmentDto.name);
      await this.ensureReferencesAreValid(createDepartmentDto);
      const domain = DepartmentMapper.fromDto(createDepartmentDto);
      domain.createdBy = actor?.id;
      const entity = DepartmentMapper.toEntity(domain);
      const savedEntity = await this.departmentRepository.create(entity);
      const response = await this.toResponseWithAuditNames(
        DepartmentMapper.toDomain(savedEntity),
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'people',
        entityType: 'department',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Create department');
    }
  }

  async findAll(
    query: ListDepartmentsQueryDto,
  ): Promise<PaginatedResult<DepartmentResponseDto>> {
    try {
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      const search = query.search?.trim() || undefined;

      const { items, total } = await this.departmentRepository.findAllPaginated({
        page,
        limit,
        search,
        created: query.created,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
      });

      const departments = items.map((entity) => DepartmentMapper.toDomain(entity));
      const auditActorNames = await this.findAuditActorNames(departments);
      const data = departments.map((department) =>
        this.toResponse(department, auditActorNames),
      );

      return buildPaginatedResult(data, total, page, limit);
    } catch (error) {
      handleModuleError(error, this.logger, 'List departments');
    }
  }

  async findById(id: string): Promise<DepartmentResponseDto> {
    try {
      const department = await this.findDomainByIdOrThrow(id);
      return this.toResponseWithAuditNames(department);
    } catch (error) {
      handleModuleError(error, this.logger, 'Get department');
    }
  }

  async update(
    id: string,
    updateDepartmentDto: UpdateDepartmentDto,
    actor?: AuditActor,
  ): Promise<DepartmentResponseDto> {
    try {
      const hasUpdates =
        updateDepartmentDto.name !== undefined ||
        updateDepartmentDto.parentDepartmentId !== undefined ||
        updateDepartmentDto.headEmployeeId !== undefined;
      if (!hasUpdates) {
        throw new BadRequestException('At least one field must be provided');
      }

      const existingDepartment = await this.findDomainByIdOrThrow(id);
      if (updateDepartmentDto.name !== undefined) {
        await this.ensureNameIsAvailable(updateDepartmentDto.name, id);
      }
      await this.ensureReferencesAreValid(updateDepartmentDto, id);

      await this.departmentRepository.update(id, {
        ...DepartmentMapper.toUpdateEntity(updateDepartmentDto, actor?.id),
        updatedAt: new Date(),
      });

      const updatedDepartment = await this.findDomainByIdOrThrow(id);
      const response = await this.toResponseWithAuditNames(updatedDepartment);

      await this.auditLogService.recordChange({
        actor,
        module: 'people',
        entityType: 'department',
        entityId: id,
        action: AuditAction.UPDATE,
        before: DepartmentMapper.toResponse(existingDepartment),
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Update department');
    }
  }

  async delete(id: string, actor: AuditActor): Promise<void> {
    try {
      const department = await this.findDomainByIdOrThrow(id);
      await this.departmentRepository.softDelete(id, actor.id);
      await this.auditLogService.recordChange({
        actor,
        module: 'people',
        entityType: 'department',
        entityId: id,
        action: AuditAction.DELETE,
        before: DepartmentMapper.toResponse(department),
      });
    } catch (error) {
      handleModuleError(error, this.logger, 'Delete department');
    }
  }

  async findDomainByIdOrThrow(id: string): Promise<DepartmentDomain> {
    const entity = await this.departmentRepository.findById(id);
    if (!entity) {
      throwAppError(ErrorCode.DEPARTMENT_NOT_FOUND, 'Department not found', {
        departmentId: id,
      });
    }

    return DepartmentMapper.toDomain(entity);
  }

  private async ensureNameIsAvailable(
    name: string,
    currentDepartmentId?: string,
  ): Promise<void> {
    const existing = await this.departmentRepository.findByName(name);
    if (existing && existing.id !== currentDepartmentId) {
      throwAppError(
        ErrorCode.DEPARTMENT_NAME_ALREADY_EXISTS,
        'A department with this name already exists',
        { name },
      );
    }
  }

  private async ensureReferencesAreValid(
    payload: Pick<
      UpdateDepartmentDto,
      'parentDepartmentId' | 'headEmployeeId'
    >,
    currentDepartmentId?: string,
  ): Promise<void> {
    if (payload.parentDepartmentId !== undefined) {
      if (payload.parentDepartmentId === currentDepartmentId) {
        throw new BadRequestException(
          'parentDepartmentId cannot be same as department id',
        );
      }

      if (payload.parentDepartmentId) {
        await this.findDomainByIdOrThrow(payload.parentDepartmentId);
      }
    }

    if (payload.headEmployeeId) {
      await this.userService.findDomainByIdOrThrow(payload.headEmployeeId);
    }
  }

  private async toResponseWithAuditNames(
    department: DepartmentDomain,
  ): Promise<DepartmentResponseDto> {
    const auditActorNames = await this.findAuditActorNames([department]);
    return this.toResponse(department, auditActorNames);
  }

  private async findAuditActorNames(
    departments: DepartmentDomain[],
  ): Promise<Record<string, string>> {
    const actorIds = departments.flatMap((department) => [
      department.createdBy,
      department.updatedBy,
    ]);

    return this.userService.findDisplayNamesByIds(
      actorIds.filter((actorId): actorId is string => Boolean(actorId)),
    );
  }

  private toResponse(
    department: DepartmentDomain,
    auditActorNames: Record<string, string>,
  ): DepartmentResponseDto {
    const response = DepartmentMapper.toResponse(department);
    return {
      ...response,
      createdByName: response.createdBy
        ? auditActorNames[response.createdBy]
        : undefined,
      updatedByName: response.updatedBy
        ? auditActorNames[response.updatedBy]
        : undefined,
    };
  }
}
