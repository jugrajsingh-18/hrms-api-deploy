import { Inject, Injectable } from '@nestjs/common';
import { existsSync } from 'fs';
import { basename } from 'path';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger as WinstonLogger } from 'winston';
import { throwAppError } from '../../../../common/errors/app-error';
import { ErrorCode } from '../../../../common/errors/error-code.enum';
import { AuditAction } from '../../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../../audit-log/services/audit-log.service';
import { JobPortalNotificationEventType } from '../../../notification/domain/job-portal-notification-event-type.enum';
import { NotificationEventService } from '../../../notification/services/notification-event.service';
import { UserService } from '../../../user/services/user.service';
import { BoardRepository } from '../../boards/infrastructure/repositories/board.repository';
import {
  CandidateStatus,
  CandidateSubStatus,
  CANDIDATE_SUB_STATUS_BY_STATUS,
  getCandidateStatusForSubStatus,
} from '../domain/candidate-status.enum';
import { AssignCandidateAssigneesDto } from '../dto/assign-candidate-assignees.dto';
import {
  AssignCandidateAssigneesDataDto,
  CandidateAssignmentResponseDto,
  UpdateCandidateAssigneesDataDto,
} from '../dto/candidate-assignment-response.dto';
import { AuditLogResponseDto } from '../../../audit-log/dto/audit-log-response.dto';
import { JobOpeningRepository } from '../../job-openings/infrastructure/repositories/job-opening.repository';
import { UserRepository } from '../../../user/infrastructure/repositories/user.repository';
import { CandidateSecureAccessResponseDto } from '../dto/candidate-secure-access-response.dto';
import { CandidateListResponseDto } from '../dto/candidate-list-response.dto';
import { CandidateQueryDto } from '../dto/candidate-query.dto';
import { CreateCandidateDto } from '../dto/create-candidate.dto';
import { CandidateDetailResponseDto } from '../dto/candidate-detail-response.dto';
import { GrantCandidateSecureAccessDto } from '../dto/grant-candidate-secure-access.dto';
import { ReplaceCandidateSecureAccessDto } from '../dto/grant-candidate-secure-access.dto';
import {
  CandidateNamedReferenceDto,
  CandidateResponseDto,
} from '../dto/candidate-response.dto';
import { UpdateCandidateDto } from '../dto/update-candidate.dto';
import { UpdateCandidateAssigneesDto } from '../dto/update-candidate-assignees.dto';
import { CandidateCommentRepository } from '../comments/infrastructure/repositories/candidate-comment.repository';
import { CandidateHistoryService } from '../history/services/candidate-history.service';
import { CandidateRepository } from '../infrastructure/repositories/candidate.repository';
import {
  CandidateUploadFile,
  cleanupCandidateUpload,
  resolveCandidateUploadPath,
  toRelativeUploadPath,
} from '../infrastructure/upload/candidate-upload.helper';
import { CandidateMapper } from '../mapper/candidate.mapper';

@Injectable()
export class CandidateService {
  constructor(
    private readonly candidateRepository: CandidateRepository,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
    private readonly boardRepository: BoardRepository,
    private readonly userRepository: UserRepository,
    private readonly jobOpeningRepository: JobOpeningRepository,
    private readonly notificationEventService: NotificationEventService,
    private readonly candidateCommentRepository: CandidateCommentRepository,
    private readonly candidateHistoryService: CandidateHistoryService,
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: WinstonLogger,
  ) {}

  async create(
    createCandidateDto: CreateCandidateDto,
    actor: AuditActor,
    file: CandidateUploadFile,
  ): Promise<CandidateResponseDto> {
    const normalizedCreateCandidateDto: CreateCandidateDto = {
      ...createCandidateDto,
      filePath: toRelativeUploadPath(file.path),
    };

    try {
      const domain = CandidateMapper.fromDto(normalizedCreateCandidateDto);
      domain.createdBy = actor.id;
      domain.assigneeIds = this.uniqueIds(domain.assigneeIds);
      domain.candidateAccessUserIds = this.uniqueIds(
        domain.candidateAccessUserIds,
      );
      const assignmentBoardId = this.getAssignmentBoardId(
        domain.boardIds,
        domain.assigneeIds,
      );

      if (domain.candidateAppliedFor) {
        await this.ensureJobOpeningExists(domain.candidateAppliedFor);
      }
      this.validateCandidateStatusAndSubStatus(domain.status, domain.subStatus);
      await this.ensureUsersExist([
        ...domain.assigneeIds,
        ...domain.candidateAccessUserIds,
      ]);

      const savedAggregate = await this.candidateRepository.create(
        CandidateMapper.toEntity(domain),
        domain.assigneeIds,
        domain.candidateAccessUserIds,
        assignmentBoardId,
      );
      const response = await this.enrichResponse(
        CandidateMapper.toResponse(CandidateMapper.toDomain(savedAggregate)),
        actor,
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      this.logger.info('Candidate created', {
        module: 'job_portal',
        entityType: 'candidate',
        entityId: response.id,
        actorUserId: actor.id,
        candidateAppliedFor: response.candidateAppliedFor,
        assigneeCount: response.assignees.length,
        candidateAccessCount: response.candidateAccess.length,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to create candidate', {
        module: 'job_portal',
        entityType: 'candidate',
        actorUserId: actor.id,
        payload: normalizedCreateCandidateDto,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      cleanupCandidateUpload(file?.path);
      throw error;
    }
  }

  async findAll(
    query: CandidateQueryDto,
    actor: AuditActor,
  ): Promise<CandidateListResponseDto> {
    try {
      if (
        query.createdFrom &&
        query.createdTo &&
        new Date(query.createdFrom) > new Date(query.createdTo)
      ) {
        throwAppError(
          ErrorCode.CANDIDATE_INVALID_DATE_RANGE,
          'createdFrom must be less than or equal to createdTo',
          {
            createdFrom: query.createdFrom,
            createdTo: query.createdTo,
          },
        );
      }

      if (
        query.experienceMin !== undefined &&
        query.experienceMax !== undefined &&
        query.experienceMin > query.experienceMax
      ) {
        throwAppError(
          ErrorCode.CANDIDATE_INVALID_EXPERIENCE_RANGE,
          'experienceMin must be less than or equal to experienceMax',
          {
            experienceMin: query.experienceMin,
            experienceMax: query.experienceMax,
          },
        );
      }

      this.validateCandidateStatusAndSubStatus(query.status, query.subStatus);

      const { aggregates, total } = await this.candidateRepository.findAll(
        query,
        actor,
      );
      const items = await this.enrichResponses(
        aggregates.map((aggregate) =>
          CandidateMapper.toResponse(CandidateMapper.toDomain(aggregate)),
        ),
        actor,
      );

      this.logger.info('Candidates retrieved', {
        module: 'job_portal',
        entityType: 'candidate',
        actorUserId: actor.id,
        page: query.page,
        limit: query.limit,
        total,
        filters: {
          search: query.search,
          status: query.status,
          subStatus: query.subStatus,
          candidateAppliedFor: query.candidateAppliedFor,
          leadSource: query.leadSource,
          experienceMin: query.experienceMin,
          experienceMax: query.experienceMax,
          currentJobLocation: query.currentJobLocation,
          previousPosition: query.previousPosition,
          assignedUserId: query.assignedUserId,
          boardId: query.boardId,
          candidateAccessUserId: query.candidateAccessUserId,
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
        ...(query.boardId ? { candidateCountForBoard: total } : {}),
      };
    } catch (error) {
      this.logger.error('Failed to retrieve candidates', {
        module: 'job_portal',
        entityType: 'candidate',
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

  async findById(
    id: string,
    actor: AuditActor,
  ): Promise<CandidateDetailResponseDto> {
    try {
      const entity = await this.candidateRepository.findById(id);
      if (!entity) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId: id,
        });
      }

      const hasAccess = await this.candidateRepository.canActorAccessCandidate(
        id,
        actor,
      );
      if (!hasAccess) {
        throwAppError(
          ErrorCode.CANDIDATE_ACCESS_DENIED,
          'You do not have access to this candidate',
          { candidateId: id },
        );
      }

      const aggregate = await this.candidateRepository.findAggregateById(id);
      if (!aggregate) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId: id,
        });
      }

      const response = await this.enrichDetailResponse(
        CandidateMapper.toResponse(CandidateMapper.toDomain(aggregate)),
        actor,
      );

      this.logger.info('Candidate retrieved', {
        module: 'job_portal',
        entityType: 'candidate',
        entityId: id,
        actorUserId: actor.id,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to retrieve candidate', {
        module: 'job_portal',
        entityType: 'candidate',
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

  async getResumeById(
    candidateId: string,
    actor: AuditActor,
  ): Promise<{ fileName: string; resolvedPath: string }> {
    try {
      const entity = await this.candidateRepository.findById(candidateId);
      if (!entity) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId,
        });
      }

      const hasAccess = await this.candidateRepository.canActorAccessCandidate(
        candidateId,
        actor,
      );
      if (!hasAccess) {
        throwAppError(
          ErrorCode.CANDIDATE_ACCESS_DENIED,
          'You do not have access to this candidate',
          { candidateId },
        );
      }

      if (!entity.filePath) {
        throwAppError(
          ErrorCode.CANDIDATE_RESUME_NOT_FOUND,
          'Candidate resume not found',
          { candidateId },
        );
      }

      const resolvedPath = resolveCandidateUploadPath(entity.filePath);
      if (!existsSync(resolvedPath)) {
        throwAppError(
          ErrorCode.CANDIDATE_RESUME_NOT_FOUND,
          'Candidate resume not found',
          { candidateId },
        );
      }

      this.logger.info('Candidate resume retrieved', {
        module: 'job_portal',
        entityType: 'candidate_resume',
        entityId: candidateId,
        actorUserId: actor.id,
      });

      return {
        fileName: basename(resolvedPath),
        resolvedPath,
      };
    } catch (error) {
      this.logger.error('Failed to retrieve candidate resume', {
        module: 'job_portal',
        entityType: 'candidate_resume',
        entityId: candidateId,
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
    updateCandidateDto: UpdateCandidateDto,
    actor: AuditActor,
    file?: CandidateUploadFile,
  ): Promise<CandidateResponseDto> {
    const normalizedUpdateCandidateDto: UpdateCandidateDto = file
      ? {
          ...updateCandidateDto,
          filePath: toRelativeUploadPath(file.path),
        }
      : updateCandidateDto;

    try {
      if (!this.hasUpdatableFields(normalizedUpdateCandidateDto)) {
        throwAppError(
          ErrorCode.CANDIDATE_UPDATE_PAYLOAD_REQUIRED,
          'At least one updatable candidate field must be provided',
        );
      }

      const existingAggregate = await this.candidateRepository.findAggregateById(id);
      if (!existingAggregate) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId: id,
        });
      }

      const existingResponse = await this.enrichResponse(
        CandidateMapper.toResponse(CandidateMapper.toDomain(existingAggregate)),
        actor,
      );
      const previousResumePath = existingAggregate.candidate.filePath;

      const candidateAccessUserIds =
        normalizedUpdateCandidateDto.candidateAccessUserIds !== undefined
          ? this.uniqueIds(normalizedUpdateCandidateDto.candidateAccessUserIds ?? [])
          : normalizedUpdateCandidateDto.candidateAccess !== undefined
            ? this.uniqueIds(normalizedUpdateCandidateDto.candidateAccess ?? [])
            : undefined;

      if (normalizedUpdateCandidateDto.candidateAppliedFor) {
        await this.ensureJobOpeningExists(
          normalizedUpdateCandidateDto.candidateAppliedFor,
        );
      }
      this.validateCandidateStatusAndSubStatus(
        (normalizedUpdateCandidateDto.status ?? existingAggregate.candidate.status) as
          | CandidateStatus
          | undefined
          | null,
        (normalizedUpdateCandidateDto.subStatus ??
          existingAggregate.candidate.subStatus) as
          | CandidateSubStatus
          | undefined
          | null,
      );
      await this.ensureUsersExist(candidateAccessUserIds ?? []);

      await this.candidateRepository.update(
        id,
        CandidateMapper.toUpdateEntity(normalizedUpdateCandidateDto, actor.id),
        { candidateAccessUserIds },
      );

      const updatedAggregate = await this.candidateRepository.findAggregateById(id);
      if (!updatedAggregate) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId: id,
        });
      }

      const response = await this.enrichResponse(
        CandidateMapper.toResponse(CandidateMapper.toDomain(updatedAggregate)),
        actor,
      );

      if (
        file &&
        previousResumePath &&
        previousResumePath !== response.filePath
      ) {
        this.cleanupStoredResume(previousResumePath);
      }

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate',
        entityId: id,
        action: AuditAction.UPDATE,
        before: existingResponse,
        after: response,
      });
      await this.logCandidateUpdateHistory(existingResponse, response, actor);

      if (
        existingAggregate.candidate.status !== updatedAggregate.candidate.status ||
        existingAggregate.candidate.subStatus !== updatedAggregate.candidate.subStatus
      ) {
        const assignments =
          await this.candidateRepository.findAssignmentsByCandidate(id);
        const recipientUserIds = this.uniqueIds(
          assignments.map((assignment) => assignment.userId),
        );

        if (recipientUserIds.length > 0) {
          await this.enqueueNotificationEventSafely(
            JobPortalNotificationEventType.STAGE_UPDATED,
            {
              candidateId: id,
              candidateName: updatedAggregate.candidate.name,
              status: updatedAggregate.candidate.status,
              subStatus: updatedAggregate.candidate.subStatus,
              updatedBy: actor.id,
              recipientUserIds,
              linkUrl: this.buildCandidateNotificationLink(
                id,
                updatedAggregate.candidate.status,
              ),
            },
            actor.id,
          );
        }
      }

      this.logger.info('Candidate updated', {
        module: 'job_portal',
        entityType: 'candidate',
        entityId: id,
        actorUserId: actor.id,
        updatedFields: Object.keys(normalizedUpdateCandidateDto),
        historyTracked: this.hasImportantCandidateChanges(
          existingResponse,
          response,
        ),
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to update candidate', {
        module: 'job_portal',
        entityType: 'candidate',
        entityId: id,
        actorUserId: actor.id,
        payload: normalizedUpdateCandidateDto,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      cleanupCandidateUpload(file?.path);
      throw error;
    }
  }

  async grantSecureAccess(
    candidateId: string,
    dto: GrantCandidateSecureAccessDto,
    actor: AuditActor,
  ): Promise<CandidateSecureAccessResponseDto[]> {
    try {
      const candidate = await this.candidateRepository.findById(candidateId);
      if (!candidate) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId,
        });
      }

      const uniqueUserIds = this.uniqueIds(dto.userIds);
      await this.ensureActiveUsersExist(uniqueUserIds);

      const existingUserIds =
        await this.candidateRepository.findExistingSecureAccessUserIds(
          candidateId,
          uniqueUserIds,
        );

      if (existingUserIds.length > 0) {
        throwAppError(
          ErrorCode.CANDIDATE_SECURE_ACCESS_ALREADY_EXISTS,
          'Secure access already exists for one or more users',
          {
            candidateId,
            userIds: existingUserIds,
          },
        );
      }

      const createdRecords = await this.candidateRepository.grantSecureAccess(
        candidateId,
        uniqueUserIds,
        actor.id,
      );
      const response =
        await this.toCandidateSecureAccessResponses(createdRecords);

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate_secure_access',
        entityId: candidateId,
        action: AuditAction.CREATE,
        after: {
          candidateId,
          grantedAccess: response,
        },
      });
      await this.candidateHistoryService.logHistory({
        candidateId,
        action: 'Candidate Access Updated',
        oldValue: undefined,
        newValue: this.formatNamedReferences(
          response.map((item) => item.user),
        ),
        actor,
      });

      if (response.length > 0) {
        await this.enqueueNotificationEventSafely(
          JobPortalNotificationEventType.SECURE_ACCESS_GRANTED,
          {
            candidateId,
            candidateName: candidate.name,
            grantedUserIds: response.map((item) => item.user.id),
            grantedBy: actor.id,
            linkUrl: this.buildCandidateNotificationLink(
              candidateId,
              candidate.status,
            ),
          },
          actor.id,
        );
      }

      this.logger.info('Candidate secure access granted', {
        module: 'job_portal',
        entityType: 'candidate_secure_access',
        entityId: candidateId,
        actorUserId: actor.id,
        grantedUserIds: uniqueUserIds,
        grantedCount: response.length,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to grant candidate secure access', {
        module: 'job_portal',
        entityType: 'candidate_secure_access',
        entityId: candidateId,
        actorUserId: actor.id,
        payload: dto,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async replaceSecureAccess(
    candidateId: string,
    dto: ReplaceCandidateSecureAccessDto,
    actor: AuditActor,
  ): Promise<CandidateSecureAccessResponseDto[]> {
    try {
      if (!Array.isArray(dto.userIds)) {
        throwAppError(
          ErrorCode.CANDIDATE_SECURE_ACCESS_UPDATE_PAYLOAD_REQUIRED,
          'userIds must be provided to replace secure access',
        );
      }

      const candidate = await this.candidateRepository.findById(candidateId);
      if (!candidate) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId,
        });
      }

      const nextUserIds = this.uniqueIds(dto.userIds);
      await this.ensureActiveUsersExist(nextUserIds);

      const existingRecords =
        await this.candidateRepository.findSecureAccessByCandidateId(candidateId);
      const existingResponses =
        await this.toCandidateSecureAccessResponses(existingRecords);

      const updatedRecords = await this.candidateRepository.replaceSecureAccess(
        candidateId,
        nextUserIds,
        actor.id,
      );
      const response =
        await this.toCandidateSecureAccessResponses(updatedRecords);

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate_secure_access',
        entityId: candidateId,
        action: AuditAction.UPDATE,
        before: {
          candidateId,
          grantedAccess: existingResponses,
        },
        after: {
          candidateId,
          grantedAccess: response,
        },
      });
      await this.logNamedReferenceHistory({
        candidateId,
        action: 'Candidate Access Updated',
        before: existingResponses.map((item) => item.user),
        after: response.map((item) => item.user),
        actor,
      });

      const existingUserIds = new Set(existingResponses.map((item) => item.user.id));
      const newlyGrantedUserIds = response
        .map((item) => item.user.id)
        .filter((userId) => !existingUserIds.has(userId));
      if (newlyGrantedUserIds.length > 0) {
        await this.enqueueNotificationEventSafely(
          JobPortalNotificationEventType.SECURE_ACCESS_GRANTED,
          {
            candidateId,
            candidateName: candidate.name,
            grantedUserIds: newlyGrantedUserIds,
            grantedBy: actor.id,
            linkUrl: this.buildCandidateNotificationLink(
              candidateId,
              candidate.status,
            ),
          },
          actor.id,
        );
      }

      this.logger.info('Candidate secure access replaced', {
        module: 'job_portal',
        entityType: 'candidate_secure_access',
        entityId: candidateId,
        actorUserId: actor.id,
        previousUserIds: existingResponses.map((item) => item.user.id),
        updatedUserIds: nextUserIds,
        previousCount: existingResponses.length,
        updatedCount: response.length,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to replace candidate secure access', {
        module: 'job_portal',
        entityType: 'candidate_secure_access',
        entityId: candidateId,
        actorUserId: actor.id,
        payload: dto,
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
      const existingAggregate = await this.candidateRepository.findAggregateById(id);
      if (!existingAggregate) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId: id,
        });
      }

      const existingResponse = await this.enrichResponse(
        CandidateMapper.toResponse(CandidateMapper.toDomain(existingAggregate)),
        actor,
      );
      const activeWorkflowBlockers =
        await this.candidateRepository.findActiveWorkflowDeleteBlockers(id);

      if (activeWorkflowBlockers.length) {
        throwAppError(
          ErrorCode.CANDIDATE_DELETE_BLOCKED,
          'Candidate cannot be deleted while active recruitment workflows exist',
          {
            candidateId: id,
            blockers: activeWorkflowBlockers,
          },
        );
      }

      await this.candidateRepository.softDelete(id, actor.id);

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate',
        entityId: id,
        action: AuditAction.DELETE,
        before: existingResponse,
      });

      this.logger.info('Candidate deleted', {
        module: 'job_portal',
        entityType: 'candidate',
        entityId: id,
        actorUserId: actor.id,
      });
    } catch (error) {
      this.logger.error('Failed to delete candidate', {
        module: 'job_portal',
        entityType: 'candidate',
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

  async assignAssignees(
    candidateId: string,
    assignCandidateAssigneesDto: AssignCandidateAssigneesDto,
    actor: AuditActor,
  ): Promise<AssignCandidateAssigneesDataDto> {
    try {
      const candidate = await this.candidateRepository.findById(candidateId);
      if (!candidate) {
        throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
          candidateId,
        });
      }

      const board = await this.boardRepository.findById(
        assignCandidateAssigneesDto.boardId,
      );
      if (!board) {
        throwAppError(
          ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_NOT_FOUND,
          'Board not found',
          { boardId: assignCandidateAssigneesDto.boardId },
        );
      }
      if (!board.isEnabled) {
        throwAppError(
          ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_DISABLED,
          'Disabled boards cannot receive candidate assignees',
          { boardId: assignCandidateAssigneesDto.boardId },
        );
      }

      const uniqueUserIds = this.uniqueIds(assignCandidateAssigneesDto.userIds);
      await this.ensureActiveUsersExist(uniqueUserIds);

      const existingUserIds =
        await this.candidateRepository.findExistingAssignedUserIds(
          candidateId,
          assignCandidateAssigneesDto.boardId,
          uniqueUserIds,
        );

      const skipped: AssignCandidateAssigneesDataDto['skipped'] = [];
      const assignmentsToCreate: Array<{
        candidateId: string;
        boardId: string;
        userId: string;
        assignedAt: Date;
        assignedBy: string;
      }> = [];
      const assignedAt = new Date();
      const seenUserIds = new Set<string>();

      for (const userId of assignCandidateAssigneesDto.userIds) {
        if (seenUserIds.has(userId)) {
          skipped.push({
            userId,
            reason: 'Duplicate user in request',
          });
          continue;
        }

        seenUserIds.add(userId);

        if (existingUserIds.has(userId)) {
          skipped.push({
            userId,
            reason: 'Assignment already exists for this candidate, board, and user',
          });
          continue;
        }

        assignmentsToCreate.push({
          candidateId,
          boardId: assignCandidateAssigneesDto.boardId,
          userId,
          assignedAt,
          assignedBy: actor.id,
        });
      }

      const createdAssignments =
        await this.candidateRepository.insertAssignmentsTransactionally(
          assignmentsToCreate,
        );
      if (createdAssignments.length > 0) {
        await this.advanceCandidateToHrReview(candidateId, actor);
      }
      const assigned = await this.enrichCandidateAssignmentResponses(
        createdAssignments.map((assignment) =>
          this.toCandidateAssignmentResponse(assignment, candidate.name),
        ),
      );
      const enrichedSkipped = await this.enrichSkippedCandidateAssignments(
        skipped,
      );

      this.logger.info('Candidate assignees processed', {
        module: 'job_portal',
        entityType: 'candidate_assignment',
        entityId: candidateId,
        actorUserId: actor.id,
        boardId: assignCandidateAssigneesDto.boardId,
        requestedUserCount: assignCandidateAssigneesDto.userIds.length,
        assignedCount: assigned.length,
        skippedCount: skipped.length,
      });

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate_assignment',
        entityId: candidateId,
        action: AuditAction.CREATE,
        after: {
          candidateId,
          boardId: assignCandidateAssigneesDto.boardId,
          assigned,
          skipped: enrichedSkipped,
        },
      });
      if (assigned.length > 0) {
        await this.logAssignmentHistory({
          candidateId,
          action: 'Assignees Updated',
          before: [],
          after: assigned,
          actor,
        });
      }

      if (createdAssignments.length > 0) {
        await this.enqueueNotificationEventSafely(
          JobPortalNotificationEventType.CANDIDATE_ASSIGNED,
          {
            candidateId,
            candidateName: candidate.name,
            boardId: assignCandidateAssigneesDto.boardId,
            boardName: board.name,
            subStatus: CandidateSubStatus.HR_REVIEW,
            assignedUserIds: createdAssignments.map(
              (assignment) => assignment.userId,
            ),
            assignedBy: actor.id,
            linkUrl: this.buildCandidateNotificationLink(
              candidateId,
              CandidateStatus.IN_PROGRESS,
            ),
          },
          actor.id,
        );
      }

      return enrichedSkipped.length
        ? { assigned, skipped: enrichedSkipped }
        : { assigned };
    } catch (error) {
      this.logger.error('Failed to assign candidate assignees', {
        module: 'job_portal',
        entityType: 'candidate_assignment',
        entityId: candidateId,
        actorUserId: actor.id,
        payload: assignCandidateAssigneesDto,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async updateAssignees(
    candidateId: string,
    updateCandidateAssigneesDto: UpdateCandidateAssigneesDto,
    actor: AuditActor,
  ): Promise<UpdateCandidateAssigneesDataDto> {
    try {
      if (
        updateCandidateAssigneesDto.boardId === undefined &&
        updateCandidateAssigneesDto.userIds === undefined
      ) {
        throwAppError(
          ErrorCode.CANDIDATE_ASSIGNMENT_UPDATE_PAYLOAD_REQUIRED,
          'At least one assignee field must be provided',
          { fields: ['boardId', 'userIds'] },
        );
      }

      await this.ensureCandidateExists(candidateId);
      const candidateAssignments =
        await this.candidateRepository.findAssignmentsByCandidate(candidateId);
      const assignedBoardIds = [...new Set(
        candidateAssignments.map((assignment) => assignment.boardId),
      )];
      const resolvedCurrentBoardId = this.resolveCurrentAssignmentBoardId(
        assignedBoardIds,
      );
      const targetBoardId =
        updateCandidateAssigneesDto.boardId ?? resolvedCurrentBoardId;

      if (!targetBoardId) {
        throwAppError(
          ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_REQUIRED,
          'boardId is required when the candidate is not assigned to exactly one board',
          { candidateId },
        );
      }

      await this.ensureBoardIsAssignable(targetBoardId);

      const sourceBoardId =
        updateCandidateAssigneesDto.boardId !== undefined
          ? assignedBoardIds.includes(updateCandidateAssigneesDto.boardId)
            ? updateCandidateAssigneesDto.boardId
            : resolvedCurrentBoardId
          : resolvedCurrentBoardId;

      const existingAssignments = sourceBoardId
        ? candidateAssignments.filter(
            (assignment) => assignment.boardId === sourceBoardId,
          )
        : [];
      const candidate = await this.candidateRepository.findById(candidateId);
      const existingResponses = await this.enrichCandidateAssignmentResponses(
        existingAssignments.map((assignment) =>
          this.toCandidateAssignmentResponse(
            assignment,
            candidate?.name,
          ),
        ),
      );

      const nextUserIds =
        updateCandidateAssigneesDto.userIds !== undefined
          ? this.uniqueIds(updateCandidateAssigneesDto.userIds)
          : [...new Set(existingAssignments.map((assignment) => assignment.userId))];
      await this.ensureActiveUsersExist(nextUserIds);

      const existingUserIds = new Set(
        existingAssignments.map((assignment) => assignment.userId),
      );
      const requestedUserIds = new Set(nextUserIds);
      const isBoardMove =
        sourceBoardId !== undefined && sourceBoardId !== targetBoardId;
      const userIdsToRemove = [...existingUserIds].filter(
        (userId) => !requestedUserIds.has(userId),
      );
      const userIdsToAdd = isBoardMove
        ? nextUserIds
        : nextUserIds.filter((userId) => !existingUserIds.has(userId));

      const updatedAssignments =
        await this.candidateRepository.replaceAssignmentsTransactionally({
          candidateId,
          boardId: sourceBoardId ?? targetBoardId,
          nextBoardId: targetBoardId,
          userIdsToRemove,
          assignmentsToAdd: userIdsToAdd.map((userId) => ({
            candidateId,
            boardId: targetBoardId,
            userId,
            assignedAt: new Date(),
            assignedBy: actor.id,
          })),
        });

      const responseAssignments = await this.enrichCandidateAssignmentResponses(
        updatedAssignments.map((assignment) =>
          this.toCandidateAssignmentResponse(
            assignment,
            candidate?.name,
          ),
        ),
      );

      this.logger.info('Candidate assignees updated', {
        module: 'job_portal',
        entityType: 'candidate_assignment',
        entityId: candidateId,
        actorUserId: actor.id,
        sourceBoardId: sourceBoardId ?? null,
        targetBoardId,
        previousAssigneeCount: existingAssignments.length,
        requestedAssigneeCount:
          updateCandidateAssigneesDto.userIds?.length ?? existingAssignments.length,
        updatedAssigneeCount: responseAssignments.length,
        addedUserIds: userIdsToAdd,
        removedUserIds: userIdsToRemove,
      });

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate_assignment',
        entityId: candidateId,
        action: AuditAction.UPDATE,
        before: {
          candidateId,
          boardId: sourceBoardId ?? null,
          assignees: existingResponses,
        },
        after: {
          candidateId,
          boardId: targetBoardId,
          assignees: responseAssignments,
        },
      });

      if (userIdsToAdd.length > 0) {
        const targetBoard = await this.boardRepository.findById(targetBoardId);
        const currentAggregate =
          await this.candidateRepository.findAggregateById(candidateId);
        await this.enqueueNotificationEventSafely(
          JobPortalNotificationEventType.CANDIDATE_ASSIGNED,
          {
            candidateId,
            candidateName: candidate?.name ?? 'Candidate',
            boardId: targetBoardId,
            boardName: targetBoard?.name ?? 'Board',
            subStatus: currentAggregate?.candidate.subStatus ?? null,
            assignedUserIds: userIdsToAdd,
            assignedBy: actor.id,
            linkUrl: this.buildCandidateNotificationLink(
              candidateId,
              currentAggregate?.candidate.status ?? null,
            ),
          },
          actor.id,
        );
      }
      if (sourceBoardId !== targetBoardId) {
        await this.logBoardHistory({
          candidateId,
          beforeBoardId: sourceBoardId,
          afterBoardId: targetBoardId,
          actor,
        });
      }
      await this.logAssignmentHistory({
        candidateId,
        action: 'Assignees Updated',
        before: existingResponses,
        after: responseAssignments,
        actor,
      });

      return {
        assignments: responseAssignments,
      };
    } catch (error) {
      this.logger.error('Failed to update candidate assignees', {
        module: 'job_portal',
        entityType: 'candidate_assignment',
        entityId: candidateId,
        actorUserId: actor.id,
        payload: updateCandidateAssigneesDto,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  private async ensureCandidateExists(candidateId: string): Promise<void> {
    const candidate = await this.candidateRepository.findById(candidateId);
    if (!candidate) {
      throwAppError(ErrorCode.CANDIDATE_NOT_FOUND, 'Candidate not found', {
        candidateId,
      });
    }
  }

  private async logCandidateUpdateHistory(
    before: CandidateResponseDto,
    after: CandidateResponseDto,
    actor: AuditActor,
  ): Promise<void> {
    const historyEvents: Array<{
      action: string;
      oldValue?: string;
      newValue?: string;
    }> = [
      {
        action: 'Name Updated',
        oldValue: before.name,
        newValue: after.name,
      },
      {
        action: 'Email Updated',
        oldValue: before.email,
        newValue: after.email,
      },
      {
        action: 'Contact Updated',
        oldValue: before.contact,
        newValue: after.contact,
      },
      {
        action: 'Applied For Updated',
        oldValue: before.candidateAppliedForName ?? before.candidateAppliedFor,
        newValue: after.candidateAppliedForName ?? after.candidateAppliedFor,
      },
      {
        action: 'Lead Source Updated',
        oldValue: before.leadSource,
        newValue: after.leadSource,
      },
      {
        action: 'Experience Updated',
        oldValue: before.experience,
        newValue: after.experience,
      },
      {
        action: 'Resume Updated',
        oldValue: before.filePath,
        newValue: after.filePath,
      },
      {
        action: 'Current Job Location Updated',
        oldValue: before.currentJobLocation,
        newValue: after.currentJobLocation,
      },
      {
        action: 'Notice Period Updated',
        oldValue: before.noticePeriod,
        newValue: after.noticePeriod,
      },
      {
        action: 'Current Organization Updated',
        oldValue: before.currentOrganization,
        newValue: after.currentOrganization,
      },
      {
        action: 'Current CTC Updated',
        oldValue: before.currentCTC,
        newValue: after.currentCTC,
      },
      {
        action: 'Expected CTC Updated',
        oldValue: before.expectedCTC,
        newValue: after.expectedCTC,
      },
      {
        action: 'Previous Position Updated',
        oldValue: before.previousPosition,
        newValue: after.previousPosition,
      },
      {
        action: 'Reference Name Updated',
        oldValue: before.refName,
        newValue: after.refName,
      },
      {
        action: 'Status Updated',
        oldValue: before.status,
        newValue: after.status,
      },
      {
        action: 'Sub Status Updated',
        oldValue: before.subStatus,
        newValue: after.subStatus,
      },
      {
        action: 'Additional Info Updated',
        oldValue: before.additionalInfo,
        newValue: after.additionalInfo,
      },
      {
        action: 'Board Updated',
        oldValue: this.formatNamedReferences(before.boards),
        newValue: this.formatNamedReferences(after.boards),
      },
      {
        action: 'Assignees Updated',
        oldValue: this.formatNamedReferences(before.assignees),
        newValue: this.formatNamedReferences(after.assignees),
      },
      {
        action: 'Candidate Access Updated',
        oldValue: this.formatNamedReferences(before.candidateAccess),
        newValue: this.formatNamedReferences(after.candidateAccess),
      },
    ];

    for (const event of historyEvents) {
      if (this.normalizeHistoryValue(event.oldValue) === this.normalizeHistoryValue(event.newValue)) {
        continue;
      }

      await this.candidateHistoryService.logHistory({
        candidateId: after.id,
        action: event.action,
        oldValue: event.oldValue,
        newValue: event.newValue,
        actor,
      });
    }
  }

  private async logNamedReferenceHistory(options: {
    candidateId: string;
    action: string;
    before: CandidateNamedReferenceDto[];
    after: CandidateNamedReferenceDto[];
    actor: AuditActor;
  }): Promise<void> {
    const oldValue = this.formatNamedReferences(options.before);
    const newValue = this.formatNamedReferences(options.after);
    if (this.normalizeHistoryValue(oldValue) === this.normalizeHistoryValue(newValue)) {
      return;
    }

    await this.candidateHistoryService.logHistory({
      candidateId: options.candidateId,
      action: options.action,
      oldValue,
      newValue,
      actor: options.actor,
    });
  }

  private async logAssignmentHistory(options: {
    candidateId: string;
    action: string;
    before: CandidateAssignmentResponseDto[];
    after: CandidateAssignmentResponseDto[];
    actor: AuditActor;
  }): Promise<void> {
    const oldValue = this.formatAssignmentNames(options.before);
    const newValue = this.formatAssignmentNames(options.after);
    if (this.normalizeHistoryValue(oldValue) === this.normalizeHistoryValue(newValue)) {
      return;
    }

    await this.candidateHistoryService.logHistory({
      candidateId: options.candidateId,
      action: options.action,
      oldValue,
      newValue,
      actor: options.actor,
    });
  }

  private async logBoardHistory(options: {
    candidateId: string;
    beforeBoardId?: string;
    afterBoardId: string;
    actor: AuditActor;
  }): Promise<void> {
    const boards = await this.candidateRepository.findBoardNamesByIds(
      this.uniqueIds([options.beforeBoardId, options.afterBoardId]),
    );
    const boardNameById = new Map(boards.map((board) => [board.id, board.name]));

    await this.candidateHistoryService.logHistory({
      candidateId: options.candidateId,
      action: 'Board Updated',
      oldValue: options.beforeBoardId
        ? boardNameById.get(options.beforeBoardId) ?? options.beforeBoardId
        : undefined,
      newValue: boardNameById.get(options.afterBoardId) ?? options.afterBoardId,
      actor: options.actor,
    });
  }

  private formatNamedReferences(
    references?: CandidateNamedReferenceDto[],
  ): string | undefined {
    if (!references?.length) {
      return undefined;
    }

    return references
      .map((reference) => reference.name ?? reference.id)
      .filter(Boolean)
      .join(', ');
  }

  private formatAssignmentNames(
    assignments: CandidateAssignmentResponseDto[],
  ): string | undefined {
    if (!assignments.length) {
      return undefined;
    }

    return assignments
      .map((assignment) => assignment.userName ?? assignment.userId)
      .filter(Boolean)
      .join(', ');
  }

  private normalizeHistoryValue(value?: string): string {
    return value?.trim() ?? '';
  }

  private async advanceCandidateToHrReview(
    candidateId: string,
    actor: AuditActor,
  ): Promise<void> {
    const beforeAggregate =
      await this.candidateRepository.findAggregateById(candidateId);
    if (!beforeAggregate) {
      return;
    }

    const currentStatus = beforeAggregate.candidate.status;
    const currentSubStatus = beforeAggregate.candidate.subStatus;
    if (
      currentStatus === CandidateStatus.IN_PROGRESS &&
      currentSubStatus === CandidateSubStatus.HR_REVIEW
    ) {
      return;
    }

    const beforeResponse = await this.enrichResponse(
      CandidateMapper.toResponse(CandidateMapper.toDomain(beforeAggregate)),
      actor,
    );

    await this.candidateRepository.update(candidateId, {
      status: CandidateStatus.IN_PROGRESS,
      subStatus: CandidateSubStatus.HR_REVIEW,
      updatedBy: actor.id,
    });

    const afterAggregate =
      await this.candidateRepository.findAggregateById(candidateId);
    if (!afterAggregate) {
      return;
    }

    const afterResponse = await this.enrichResponse(
      CandidateMapper.toResponse(CandidateMapper.toDomain(afterAggregate)),
      actor,
    );

    await this.auditLogService.recordChange({
      actor,
      module: 'job_portal',
      entityType: 'candidate',
      entityId: candidateId,
      action: AuditAction.UPDATE,
      before: beforeResponse,
      after: afterResponse,
    });
    await this.logCandidateUpdateHistory(beforeResponse, afterResponse, actor);

    this.logger.info('Candidate status advanced after assignment', {
      module: 'job_portal',
      entityType: 'candidate',
      entityId: candidateId,
      actorUserId: actor.id,
      status: CandidateStatus.IN_PROGRESS,
      subStatus: CandidateSubStatus.HR_REVIEW,
    });
  }

  private async ensureBoardIsAssignable(boardId: string): Promise<void> {
    const board = await this.boardRepository.findById(boardId);
    if (!board) {
      throwAppError(
        ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_NOT_FOUND,
        'Board not found',
        { boardId },
      );
    }

    if (!board.isEnabled) {
      throwAppError(
        ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_DISABLED,
        'Disabled boards cannot receive candidate assignees',
        { boardId },
      );
    }
  }

  private resolveCurrentAssignmentBoardId(
    assignedBoardIds: string[],
  ): string | undefined {
    if (assignedBoardIds.length === 0) {
      return undefined;
    }

    if (assignedBoardIds.length > 1) {
      throwAppError(
        ErrorCode.CANDIDATE_ASSIGNMENT_TARGET_AMBIGUOUS,
        'boardId is required when the candidate has assignments on multiple boards',
        { boardIds: assignedBoardIds },
      );
    }

    return assignedBoardIds[0];
  }

  private async ensureJobOpeningExists(jobOpeningId: string): Promise<void> {
    const jobOpening = await this.jobOpeningRepository.findById(jobOpeningId);
    if (!jobOpening) {
      throwAppError(ErrorCode.JOB_NOT_FOUND, 'Job not found', {
        jobId: jobOpeningId,
      });
    }
  }

  private async ensureUsersExist(userIds: string[]): Promise<void> {
    const uniqueUserIds = this.uniqueIds(userIds);
    if (!uniqueUserIds.length) {
      return;
    }

    const userNames = await this.userService.findNamesByIds(uniqueUserIds);
    if (userNames.length !== uniqueUserIds.length) {
      const validUserIds = new Set(userNames.map((user) => user.id));
      const missingUserIds = uniqueUserIds.filter((id) => !validUserIds.has(id));
      throwAppError(
        ErrorCode.CANDIDATE_INVALID_USER_REFERENCE,
        'One or more referenced users were not found',
        { userIds: missingUserIds },
      );
    }
  }

  private async ensureActiveUsersExist(userIds: string[]): Promise<void> {
    const uniqueUserIds = this.uniqueIds(userIds);
    if (!uniqueUserIds.length) {
      return;
    }

    const users = await this.userRepository.findActiveByIds(uniqueUserIds);
    const foundUserIds = new Set(users.map((user) => user.id));
    const missingUserIds = uniqueUserIds.filter((id) => !foundUserIds.has(id));

    if (missingUserIds.length > 0) {
      throwAppError(
        ErrorCode.CANDIDATE_INVALID_USER_REFERENCE,
        'One or more referenced users do not exist or are inactive',
        { userIds: missingUserIds },
      );
    }
  }

  private async toCandidateSecureAccessResponses(
    records: Array<{
      candidateId: string;
      userId: string;
      grantedAt: Date;
      grantedBy?: string;
    }>,
  ): Promise<CandidateSecureAccessResponseDto[]> {
    const userIds = this.uniqueIds([
      ...records.map((record) => record.userId),
      ...records.map((record) => record.grantedBy),
    ]);
    const userNames = await this.userService.findNamesByIds(userIds);
    const userNameById = new Map(userNames.map((user) => [user.id, user.fullName]));

    return records.map((record) => ({
      candidateId: record.candidateId,
      user: {
        id: record.userId,
        name: userNameById.get(record.userId),
      } as CandidateNamedReferenceDto,
      grantedAt: record.grantedAt,
      grantedBy: record.grantedBy ?? '',
      grantedByName: record.grantedBy
        ? userNameById.get(record.grantedBy)
        : undefined,
    }));
  }

  private getAssignmentBoardId(
    boardIds: string[],
    assigneeIds: string[],
  ): string | undefined {
    if (!assigneeIds.length) {
      return undefined;
    }

    const primaryBoardId = boardIds[0];
    if (!primaryBoardId) {
      throwAppError(
        ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_REQUIRED,
        'At least one board is required when assignees are provided',
      );
    }

    return primaryBoardId;
  }

  private async enrichResponse(
    response: CandidateResponseDto,
    actor?: AuditActor,
  ): Promise<CandidateResponseDto> {
    const [enrichedResponse] = await this.enrichResponses([response], actor);
    return enrichedResponse;
  }

  private async enrichDetailResponse(
    response: CandidateResponseDto,
    actor?: AuditActor,
  ): Promise<CandidateDetailResponseDto> {
    const enrichedResponse = await this.enrichResponse(response, actor);
    const [candidateHistory, candidateAssignmentHistory, commentsCount] =
      await Promise.all([
        this.auditLogService.findLatestByEntity(
          'job_portal',
          'candidate',
          response.id,
        ),
        this.auditLogService.findLatestByEntity(
          'job_portal',
          'candidate_assignment',
          response.id,
        ),
        this.candidateCommentRepository.countByCandidateId(response.id),
      ]);
    const latestHistory = this.getLatestAuditHistory(
      candidateHistory,
      candidateAssignmentHistory,
    );

    return {
      ...enrichedResponse,
      commentsCount,
      latestHistory,
    };
  }

  private async enrichResponses(
    responses: CandidateResponseDto[],
    actor?: AuditActor,
  ): Promise<CandidateResponseDto[]> {
    if (!responses.length) {
      return [];
    }

    const jobOpeningIds = this.uniqueIds(
      responses.map((response) => response.candidateAppliedFor),
    );
    const userIds = this.uniqueIds(
      responses.flatMap((response) => [
        response.createdBy,
        response.updatedBy,
        response.deletedBy,
        ...response.assignees.map((assignee) => assignee.id),
        ...response.candidateAccess.map((access) => access.id),
      ]),
    );
    const boardIds = [...new Set(
      responses.flatMap((response) =>
        (response.boards ?? []).map((board) => board.id),
      ),
    )];

    const [jobOpenings, userNames, boards] = await Promise.all([
      this.jobOpeningRepository.findByIds(jobOpeningIds),
      this.userService.findNamesByIds(userIds),
      this.candidateRepository.findBoardNamesByIds(boardIds),
    ]);

    const jobNameById = new Map(
      jobOpenings.map((jobOpening) => [jobOpening.id, jobOpening.name]),
    );
    const userNameById = new Map(
      userNames.map((userName) => [userName.id, userName.fullName]),
    );
    const boardNameById = new Map(boards.map((board) => [board.id, board.name]));

    const enrichedResponses = responses.map((response) => ({
      ...response,
      candidateAppliedForName: response.candidateAppliedFor
        ? jobNameById.get(response.candidateAppliedFor)
        : undefined,
      boards: response.boards?.map((board) => ({
        ...board,
        name: boardNameById.get(board.id),
      })),
      assignees: this.attachNames(response.assignees, userNameById),
      candidateAccess: this.attachNames(response.candidateAccess, userNameById),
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

    return this.maskSensitiveFieldsForActor(enrichedResponses, actor);
  }

  private async maskSensitiveFieldsForActor(
    responses: CandidateResponseDto[],
    actor?: AuditActor,
  ): Promise<CandidateResponseDto[]> {
    if (!responses.length || !actor?.id) {
      return responses;
    }

    const secureAccessCandidateIds =
      await this.candidateRepository.findCandidateIdsWithSecureAccess(
        responses.map((response) => response.id),
        actor,
      );

    return Promise.all(
      responses.map(async (response) => {
        if (!secureAccessCandidateIds.has(response.id)) {
          return {
            ...response,
            noticePeriod: undefined,
            currentCTC: undefined,
            expectedCTC: undefined,
          } as CandidateResponseDto;
        }

        // Defensive re-check: confirm the actor truly has secure access for this candidate.
        // This guards against unexpected dataset issues where the bulk query might
        // return broader results than intended. This call is only made for candidates
        // that the bulk query already marked as accessible, keeping extra DB calls minimal.
        const hasAccess = await this.candidateRepository.hasSecureCandidateAccess(
          response.id,
          actor.id,
        );

        if (!hasAccess && !actor.isSuperAdmin) {
          return {
            ...response,
            noticePeriod: undefined,
            currentCTC: undefined,
            expectedCTC: undefined,
          } as CandidateResponseDto;
        }

        return response;
      }),
    );
  }

  private uniqueIds(values: Array<string | undefined>): string[] {
    return [...new Set(values.filter((value): value is string => Boolean(value)))];
  }

  private cleanupStoredResume(filePath?: string): void {
    if (!filePath) {
      return;
    }

    try {
      cleanupCandidateUpload(resolveCandidateUploadPath(filePath));
    } catch {
      // best-effort cleanup for replaced resume files
    }
  }

  private hasUpdatableFields(updateCandidateDto: UpdateCandidateDto): boolean {
    return [
      'name',
      'email',
      'contact',
      'candidateAppliedFor',
      'leadSource',
      'experience',
      'filePath',
      'currentJobLocation',
      'noticePeriod',
      'currentOrganization',
      'currentCTC',
      'expectedCTC',
      'previousPosition',
      'refName',
      'status',
      'subStatus',
      'additionalInfo',
      'candidateAccessUserIds',
      'candidateAccess',
    ].some((field) =>
      Object.prototype.hasOwnProperty.call(updateCandidateDto, field),
    );
  }

  private hasImportantCandidateChanges(
    before: CandidateResponseDto,
    after: CandidateResponseDto,
  ): boolean {
    const importantFields: Array<keyof CandidateResponseDto> = [
      'candidateAppliedFor',
      'leadSource',
      'experience',
      'currentCTC',
      'expectedCTC',
      'previousPosition',
      'status',
      'subStatus',
      'additionalInfo',
      'candidateAccess',
      'filePath',
    ];

    return importantFields.some(
      (field) =>
        JSON.stringify(before[field]) !== JSON.stringify(after[field]),
    );
  }

  private attachNames(
    references: CandidateNamedReferenceDto[],
    userNameById: Map<string, string>,
  ): CandidateNamedReferenceDto[] {
    return references.map((reference) => ({
      ...reference,
      name: userNameById.get(reference.id),
    }));
  }

  private toCandidateAssignmentResponse(
    assignment: {
      candidateId: string;
      boardId: string;
      userId: string;
      assignedAt: Date;
      assignedBy?: string;
    },
    candidateName?: string,
  ): CandidateAssignmentResponseDto {
    return {
      candidateId: assignment.candidateId,
      candidateName,
      boardId: assignment.boardId,
      userId: assignment.userId,
      assignedAt: assignment.assignedAt,
      assignedBy: assignment.assignedBy ?? '',
    };
  }

  private async enrichCandidateAssignmentResponses(
    assignments: CandidateAssignmentResponseDto[],
  ): Promise<CandidateAssignmentResponseDto[]> {
    if (!assignments.length) {
      return [];
    }

    const userIds = this.uniqueIds(
      assignments.flatMap((assignment) => [
        assignment.userId,
        assignment.assignedBy,
      ]),
    );
    const boardIds = this.uniqueIds(assignments.map((assignment) => assignment.boardId));

    const [userNames, boards] = await Promise.all([
      this.userService.findNamesByIds(userIds),
      this.candidateRepository.findBoardNamesByIds(boardIds),
    ]);

    const userNameById = new Map(
      userNames.map((user) => [user.id, user.fullName]),
    );
    const boardNameById = new Map(
      boards.map((board) => [board.id, board.name]),
    );

    return assignments.map((assignment) => ({
      ...assignment,
      boardName: boardNameById.get(assignment.boardId),
      userName: userNameById.get(assignment.userId),
      assignedByName: assignment.assignedBy
        ? userNameById.get(assignment.assignedBy)
        : undefined,
    }));
  }

  private async enrichSkippedCandidateAssignments(
    skipped: NonNullable<AssignCandidateAssigneesDataDto['skipped']>,
  ): Promise<NonNullable<AssignCandidateAssigneesDataDto['skipped']>> {
    if (!skipped.length) {
      return [];
    }

    const userNames = await this.userService.findNamesByIds(
      this.uniqueIds(skipped.map((item) => item.userId)),
    );
    const userNameById = new Map(
      userNames.map((user) => [user.id, user.fullName]),
    );

    return skipped.map((item) => ({
      ...item,
      userName: userNameById.get(item.userId),
    }));
  }

  private getLatestAuditHistory(
    ...entries: Array<AuditLogResponseDto | undefined>
  ): AuditLogResponseDto | undefined {
    return entries
      .filter((entry): entry is AuditLogResponseDto => Boolean(entry))
      .sort(
        (left, right) =>
          new Date(right.createdAt).getTime() -
          new Date(left.createdAt).getTime(),
      )[0];
  }

  private buildCandidateNotificationLink(
    candidateId: string,
    status?: CandidateStatus | string | null,
  ): string {
    const basePath = `/recruitment/candidates/${candidateId}`;

    if (!status) {
      return basePath;
    }

    const encodedStatus = encodeURIComponent(status).replace(/%20/g, '+');

    return `${basePath}?status=${encodedStatus}`;
  }

  private async enqueueNotificationEventSafely(
    type: JobPortalNotificationEventType,
    data: Record<string, unknown>,
    actorId: string,
  ): Promise<void> {
    try {
      await this.notificationEventService.enqueueJobPortalEvent(
        type,
        data as never,
        actorId,
      );
    } catch (error) {
      this.logger.error('Failed to enqueue notification event', {
        module: 'job_portal',
        type,
        actorUserId: actorId,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
    }
  }

  private validateCandidateStatusAndSubStatus(
    status?: CandidateStatus | null,
    subStatus?: CandidateSubStatus | null,
  ): void {
    if (!status && !subStatus) {
      return;
    }

    if (!status && subStatus) {
      throwAppError(
        ErrorCode.CANDIDATE_STATUS_SUBSTATUS_INVALID,
        'status is required when subStatus is provided',
        {
          subStatus,
          expectedStatus: getCandidateStatusForSubStatus(subStatus),
        },
      );
    }

    if (!subStatus) {
      return;
    }

    const allowedSubStatuses = CANDIDATE_SUB_STATUS_BY_STATUS[status!];
    if (!allowedSubStatuses.includes(subStatus)) {
      throwAppError(
        ErrorCode.CANDIDATE_STATUS_SUBSTATUS_INVALID,
        'subStatus is not valid for the selected status',
        {
          status,
          subStatus,
          allowedSubStatuses,
        },
      );
    }
  }
}
