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
import { DepartmentService } from '../../department/services/department.service';
import { DesignationDomain } from '../domain/designation.domain';
import { CreateDesignationDto } from '../dto/create-designation.dto';
import { DesignationResponseDto } from '../dto/designation-response.dto';
import { ListDesignationsQueryDto } from '../dto/list-designations-query.dto';
import { UpdateDesignationDto } from '../dto/update-designation.dto';
import { DesignationRepository } from '../infrastructure/repositories/designation.repository';
import { DesignationMapper } from '../mapper/designation.mapper';

@Injectable()
export class DesignationService {
  private readonly logger = new Logger(DesignationService.name);

  constructor(
    private readonly designationRepository: DesignationRepository,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
    private readonly departmentService: DepartmentService,
  ) {}

  async create(
    createDesignationDto: CreateDesignationDto,
    actor?: AuditActor,
  ): Promise<DesignationResponseDto> {
    try {
      await this.ensureNameIsAvailable(createDesignationDto.name);
      await this.departmentService.findDomainByIdOrThrow(
        createDesignationDto.departmentId,
      );
      const domain = DesignationMapper.fromDto(createDesignationDto);
      domain.createdBy = actor?.id;
      const entity = DesignationMapper.toEntity(domain);
      const savedEntity = await this.designationRepository.create(entity);
      const response = await this.toResponseWithAuditNames(
        DesignationMapper.toDomain(savedEntity),
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'people',
        entityType: 'designation',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Create designation');
    }
  }

  async findAll(
    query: ListDesignationsQueryDto,
  ): Promise<PaginatedResult<DesignationResponseDto>> {
    try {
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      const search = query.search?.trim() || undefined;

      const { items, total } = await this.designationRepository.findAllPaginated({
        page,
        limit,
        search,
        departmentId: query.departmentId,
        created: query.created,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
      });

      const designations = items.map((entity) => DesignationMapper.toDomain(entity));
      const auditActorNames = await this.findAuditActorNames(designations);
      const data = designations.map((designation) =>
        this.toResponse(designation, auditActorNames),
      );

      return buildPaginatedResult(data, total, page, limit);
    } catch (error) {
      handleModuleError(error, this.logger, 'List designations');
    }
  }

  async findById(id: string): Promise<DesignationResponseDto> {
    try {
      const designation = await this.findDomainByIdOrThrow(id);
      return this.toResponseWithAuditNames(designation);
    } catch (error) {
      handleModuleError(error, this.logger, 'Get designation');
    }
  }

  async update(
    id: string,
    updateDesignationDto: UpdateDesignationDto,
    actor?: AuditActor,
  ): Promise<DesignationResponseDto> {
    try {
      const hasUpdates =
        updateDesignationDto.name !== undefined ||
        updateDesignationDto.departmentId !== undefined;
      if (!hasUpdates) {
        throw new BadRequestException('At least one field must be provided');
      }

      const existingDesignation = await this.findDomainByIdOrThrow(id);
      if (updateDesignationDto.name !== undefined) {
        await this.ensureNameIsAvailable(updateDesignationDto.name, id);
      }
      if (updateDesignationDto.departmentId) {
        await this.departmentService.findDomainByIdOrThrow(
          updateDesignationDto.departmentId,
        );
      }

      await this.designationRepository.update(id, {
        ...DesignationMapper.toUpdateEntity(updateDesignationDto, actor?.id),
        updatedAt: new Date(),
      });

      const updatedDesignation = await this.findDomainByIdOrThrow(id);
      const response = await this.toResponseWithAuditNames(updatedDesignation);

      await this.auditLogService.recordChange({
        actor,
        module: 'people',
        entityType: 'designation',
        entityId: id,
        action: AuditAction.UPDATE,
        before: DesignationMapper.toResponse(existingDesignation),
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Update designation');
    }
  }

  async delete(id: string, actor: AuditActor): Promise<void> {
    try {
      const designation = await this.findDomainByIdOrThrow(id);
      await this.designationRepository.softDelete(id, actor.id);
      await this.auditLogService.recordChange({
        actor,
        module: 'people',
        entityType: 'designation',
        entityId: id,
        action: AuditAction.DELETE,
        before: DesignationMapper.toResponse(designation),
      });
    } catch (error) {
      handleModuleError(error, this.logger, 'Delete designation');
    }
  }

  private async findDomainByIdOrThrow(id: string): Promise<DesignationDomain> {
    const entity = await this.designationRepository.findById(id);
    if (!entity) {
      throwAppError(ErrorCode.DESIGNATION_NOT_FOUND, 'Designation not found', {
        designationId: id,
      });
    }

    return DesignationMapper.toDomain(entity);
  }

  private async ensureNameIsAvailable(
    name: string,
    currentDesignationId?: string,
  ): Promise<void> {
    const existing = await this.designationRepository.findByName(name);
    if (existing && existing.id !== currentDesignationId) {
      throwAppError(
        ErrorCode.DESIGNATION_NAME_ALREADY_EXISTS,
        'A designation with this name already exists',
        { name },
      );
    }
  }

  private async toResponseWithAuditNames(
    designation: DesignationDomain,
  ): Promise<DesignationResponseDto> {
    const auditActorNames = await this.findAuditActorNames([designation]);
    return this.toResponse(designation, auditActorNames);
  }

  private async findAuditActorNames(
    designations: DesignationDomain[],
  ): Promise<Record<string, string>> {
    const actorIds = designations.flatMap((designation) => [
      designation.createdBy,
      designation.updatedBy,
    ]);

    return this.userService.findDisplayNamesByIds(
      actorIds.filter((actorId): actorId is string => Boolean(actorId)),
    );
  }

  private toResponse(
    designation: DesignationDomain,
    auditActorNames: Record<string, string>,
  ): DesignationResponseDto {
    const response = DesignationMapper.toResponse(designation);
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
