import { Inject, Injectable } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger as WinstonLogger } from 'winston';
import { throwAppError } from '../../../../common/errors/app-error';
import { ErrorCode } from '../../../../common/errors/error-code.enum';
import { AuditAction } from '../../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../../audit-log/services/audit-log.service';
import { JobOpeningFilterDto } from '../dto/job-opening-filter.dto';
import { CreateJobOpeningDto } from '../dto/create-job-opening.dto';
import { JobOpeningListResponseDto } from '../dto/job-opening-list-response.dto';
import { JobOpeningResponseDto } from '../dto/job-opening-response.dto';
import { UpdateJobOpeningDto } from '../dto/update-job-opening.dto';
import { JobOpeningDomain } from '../domain/job-opening.domain';
import { JobOpeningRepository } from '../infrastructure/repositories/job-opening.repository';
import { JobOpeningMapper } from '../mapper/job-opening.mapper';
import { UserService } from '../../../user/services/user.service';

@Injectable()
export class JobOpeningService {
  constructor(
    private readonly jobOpeningRepository: JobOpeningRepository,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: WinstonLogger,
  ) {}

  async create(
    createJobOpeningDto: CreateJobOpeningDto,
    actor: AuditActor,
  ): Promise<JobOpeningResponseDto> {
    try {
      const domain = JobOpeningMapper.fromDto(createJobOpeningDto);
      domain.createdBy = actor.id;

      const savedEntity = await this.jobOpeningRepository.create(
        JobOpeningMapper.toEntity(domain),
      );
      const response = await this.enrichResponse(
        JobOpeningMapper.toResponse(JobOpeningMapper.toDomain(savedEntity)),
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'job',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      this.logger.info('Job created', {
        module: 'job_portal',
        entityType: 'job',
        entityId: response.id,
        actorUserId: actor.id,
        isOpen: response.isOpen,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to create job', {
        module: 'job_portal',
        entityType: 'job',
        actorUserId: actor.id,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async findAll(
    query: JobOpeningFilterDto,
    actor: AuditActor,
  ): Promise<JobOpeningListResponseDto> {
    try {
      if (
        query.createdFrom &&
        query.createdTo &&
        new Date(query.createdFrom) > new Date(query.createdTo)
      ) {
        throwAppError(
          ErrorCode.JOB_INVALID_DATE_RANGE,
          'createdFrom must be less than or equal to createdTo',
          {
            createdFrom: query.createdFrom,
            createdTo: query.createdTo,
          },
        );
      }

      const { entities, total } = await this.jobOpeningRepository.findAll(query);
      const items = await this.enrichResponses(
        entities.map((entity) =>
          JobOpeningMapper.toResponse(JobOpeningMapper.toDomain(entity)),
        ),
      );

      this.logger.info('Jobs retrieved', {
        module: 'job_portal',
        entityType: 'job',
        actorUserId: actor.id,
        page: query.page,
        limit: query.limit,
        total,
        filters: {
          search: query.search,
          isOpen: query.isOpen,
          createdFrom: query.createdFrom,
          createdTo: query.createdTo,
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
        },
      });

      return {
        items,
        total,
        page: query.page,
        limit: query.limit,
        totalPages: total ? Math.ceil(total / query.limit) : 0,
      };
    } catch (error) {
      this.logger.error('Failed to retrieve jobs', {
        module: 'job_portal',
        entityType: 'job',
        actorUserId: actor.id,
        query,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async findById(id: string, actor: AuditActor): Promise<JobOpeningResponseDto> {
    try {
      const jobOpening = await this.findDomainByIdOrThrow(id);
      const response = await this.enrichResponse(
        JobOpeningMapper.toResponse(jobOpening),
      );

      this.logger.info('Job retrieved', {
        module: 'job_portal',
        entityType: 'job',
        entityId: id,
        actorUserId: actor.id,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to retrieve job', {
        module: 'job_portal',
        entityType: 'job',
        entityId: id,
        actorUserId: actor.id,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async update(
    id: string,
    updateJobOpeningDto: UpdateJobOpeningDto,
    actor: AuditActor,
  ): Promise<JobOpeningResponseDto> {
    try {
      if (
        updateJobOpeningDto.name === undefined &&
        updateJobOpeningDto.description === undefined &&
        updateJobOpeningDto.isOpen === undefined
      ) {
        throwAppError(
          ErrorCode.JOB_UPDATE_PAYLOAD_REQUIRED,
          'At least one updatable job field must be provided',
        );
      }

      const existingJobOpening = await this.findDomainByIdOrThrow(id);
      await this.jobOpeningRepository.update(
        id,
        JobOpeningMapper.toUpdateEntity(updateJobOpeningDto, actor.id),
      );

      const updatedJobOpening = await this.findDomainByIdOrThrow(id);
      const response = await this.enrichResponse(
        JobOpeningMapper.toResponse(updatedJobOpening),
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'job',
        entityId: id,
        action: AuditAction.UPDATE,
        before: JobOpeningMapper.toResponse(existingJobOpening),
        after: response,
      });

      this.logger.info('Job updated', {
        module: 'job_portal',
        entityType: 'job',
        entityId: id,
        actorUserId: actor.id,
        updatedFields: Object.keys(updateJobOpeningDto),
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to update job', {
        module: 'job_portal',
        entityType: 'job',
        entityId: id,
        actorUserId: actor.id,
        payload: updateJobOpeningDto,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async delete(id: string, actor: AuditActor): Promise<void> {
    try {
      const existingJobOpening = await this.findDomainByIdOrThrow(id);

      await this.jobOpeningRepository.softDelete(id, actor.id);

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'job',
        entityId: id,
        action: AuditAction.DELETE,
        before: JobOpeningMapper.toResponse(existingJobOpening),
      });

      this.logger.info('Job deleted', {
        module: 'job_portal',
        entityType: 'job',
        entityId: id,
        actorUserId: actor.id,
      });
    } catch (error) {
      this.logger.error('Failed to delete job', {
        module: 'job_portal',
        entityType: 'job',
        entityId: id,
        actorUserId: actor.id,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  private async findDomainByIdOrThrow(id: string): Promise<JobOpeningDomain> {
    const entity = await this.jobOpeningRepository.findById(id);
    if (!entity) {
      throwAppError(ErrorCode.JOB_NOT_FOUND, 'Job not found', { jobId: id });
    }

    return JobOpeningMapper.toDomain(entity);
  }

  private async enrichResponse(
    response: JobOpeningResponseDto,
  ): Promise<JobOpeningResponseDto> {
    const [enrichedResponse] = await this.enrichResponses([response]);
    return enrichedResponse;
  }

  private async enrichResponses(
    responses: JobOpeningResponseDto[],
  ): Promise<JobOpeningResponseDto[]> {
    const actorIds = [...new Set(
      responses.flatMap((response) =>
        [response.createdBy, response.updatedBy, response.deletedBy].filter(
          (value): value is string => Boolean(value),
        ),
      ),
    )];

    if (!actorIds.length) {
      return responses;
    }

    const userNames = await this.userService.findNamesByIds(actorIds);
    const userNameById = new Map(
      userNames.map((userName) => [userName.id, userName.fullName]),
    );

    return responses.map((response) => ({
      ...response,
      createdByName: response.createdBy
        ? userNameById.get(response.createdBy)
        : undefined,
      updatedByName: response.updatedBy
        ? userNameById.get(response.updatedBy)
        : undefined,
      deletedByName: response.deletedBy
        ? userNameById.get(response.deletedBy)
        : undefined,
    }));
  }
}
