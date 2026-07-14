import { Inject, Injectable } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger as WinstonLogger } from 'winston';
import { throwAppError } from '../../../../../common/errors/app-error';
import { ErrorCode } from '../../../../../common/errors/error-code.enum';
import { AuditAction } from '../../../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../../../audit-log/services/audit-log.service';
import { RolePermissionService } from '../../../../role/services/role-permission.service';
import { UserService } from '../../../../user/services/user.service';
import { CandidateHistoryService } from '../../history/services/candidate-history.service';
import { CandidateRepository } from '../../infrastructure/repositories/candidate.repository';
import { CandidateCommentQueryDto } from '../dto/candidate-comment-query.dto';
import { CandidateCommentResponseDto } from '../dto/candidate-comment-response.dto';
import { CreateCandidateCommentDto } from '../dto/create-candidate-comment.dto';
import { UpdateCandidateCommentDto } from '../dto/update-candidate-comment.dto';
import { CandidateCommentEntity } from '../infrastructure/entities/candidate-comment.entity';
import { CandidateCommentRepository } from '../infrastructure/repositories/candidate-comment.repository';
import { CandidateCommentMapper } from '../mapper/candidate-comment.mapper';

@Injectable()
export class CandidateCommentsService {
  constructor(
    private readonly candidateRepository: CandidateRepository,
    private readonly candidateCommentRepository: CandidateCommentRepository,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
    private readonly rolePermissionService: RolePermissionService,
    private readonly candidateHistoryService: CandidateHistoryService,
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: WinstonLogger,
  ) {}

  async create(
    candidateId: string,
    dto: CreateCandidateCommentDto,
    actor: AuditActor,
  ): Promise<CandidateCommentResponseDto> {
    try {
      await this.ensureCandidateExists(candidateId);
      await this.ensureActorCanAccessCandidate(candidateId, actor);

      const entity = new CandidateCommentEntity();
      entity.candidateId = candidateId;
      entity.comment = dto.comment.trim();
      entity.createdBy = actor.id;
      entity.updatedBy = actor.id;

      const savedComment = await this.candidateCommentRepository.create(entity);
      const response = await this.enrichResponse(
        CandidateCommentMapper.toResponse(savedComment),
      );
      delete response.updatedByName;

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      this.logger.info('Candidate comment created', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: response.id,
        candidateId,
        actorUserId: actor.id,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to create candidate comment', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        candidateId,
        actorUserId: actor.id,
        payload: dto,
        error: this.toLogError(error),
      });
      throw error;
    }
  }

  async findById(
    candidateId: string,
    commentId: string,
    actor: AuditActor,
  ): Promise<CandidateCommentResponseDto> {
    try {
      await this.ensureCandidateExists(candidateId);
      await this.ensureActorCanAccessCandidate(candidateId, actor);
      const comment = await this.findCommentOrThrow(candidateId, commentId);
      const response = await this.enrichResponse(
        CandidateCommentMapper.toResponse(comment),
      );

      this.logger.info('Candidate comment retrieved', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: commentId,
        candidateId,
        actorUserId: actor.id,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to retrieve candidate comment', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: commentId,
        candidateId,
        actorUserId: actor.id,
        error: this.toLogError(error),
      });
      throw error;
    }
  }

  async findAllByCandidateId(
    candidateId: string,
    query: CandidateCommentQueryDto,
    actor: AuditActor,
  ): Promise<CandidateCommentResponseDto[]> {
    try {
      await this.ensureCandidateExists(candidateId);
      await this.ensureActorCanAccessCandidate(candidateId, actor);
      const comments = await this.candidateCommentRepository.findAllByCandidateId(
        candidateId,
        query,
      );
      const response = await this.enrichResponses(
        comments.map((comment) => CandidateCommentMapper.toResponse(comment)),
      );

      this.logger.info('Candidate comments retrieved', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        candidateId,
        actorUserId: actor.id,
        total: response.length,
        filters: {
          createdBy: query.createdBy,
          createdAt: query.createdAt,
        },
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to retrieve candidate comments', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        candidateId,
        actorUserId: actor.id,
        query,
        error: this.toLogError(error),
      });
      throw error;
    }
  }

  async update(
    candidateId: string,
    commentId: string,
    dto: UpdateCandidateCommentDto,
    actor: AuditActor,
  ): Promise<CandidateCommentResponseDto> {
    try {
      await this.ensureCandidateExists(candidateId);
      await this.ensureActorCanAccessCandidate(candidateId, actor);
      const existingComment = await this.findCommentOrThrow(
        candidateId,
        commentId,
      );
      await this.ensureActorCanModifyComment(existingComment, actor);

      const before = await this.enrichResponse(
        CandidateCommentMapper.toResponse(existingComment),
      );

      await this.candidateCommentRepository.update(commentId, {
        comment: dto.comment.trim(),
        updatedBy: actor.id,
      });

      const updatedComment = await this.findCommentOrThrow(
        candidateId,
        commentId,
      );
      const response = await this.enrichResponse(
        CandidateCommentMapper.toResponse(updatedComment),
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: commentId,
        action: AuditAction.UPDATE,
        before: {
          ...before,
          oldComment: before.comment,
        },
        after: {
          ...response,
          newComment: response.comment,
        },
      });
      await this.candidateHistoryService.logHistory({
        candidateId,
        action: 'Comment Updated',
        oldValue: this.toPlainText(before.comment),
        newValue: this.toPlainText(response.comment),
        actor,
      });

      this.logger.info('Candidate comment updated', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: commentId,
        candidateId,
        actorUserId: actor.id,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to update candidate comment', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: commentId,
        candidateId,
        actorUserId: actor.id,
        payload: dto,
        error: this.toLogError(error),
      });
      throw error;
    }
  }

  async delete(
    candidateId: string,
    commentId: string,
    actor: AuditActor,
  ): Promise<void> {
    try {
      await this.ensureCandidateExists(candidateId);
      await this.ensureActorCanAccessCandidate(candidateId, actor);
      const existingComment = await this.findCommentOrThrow(
        candidateId,
        commentId,
      );
      await this.ensureActorCanModifyComment(existingComment, actor);
      const before = await this.enrichResponse(
        CandidateCommentMapper.toResponse(existingComment),
      );

      await this.candidateCommentRepository.softDelete(commentId, actor.id);

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: commentId,
        action: AuditAction.DELETE,
        before,
      });

      this.logger.info('Candidate comment deleted', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: commentId,
        candidateId,
        actorUserId: actor.id,
      });
    } catch (error) {
      this.logger.error('Failed to delete candidate comment', {
        module: 'job_portal',
        entityType: 'candidate_comment',
        entityId: commentId,
        candidateId,
        actorUserId: actor.id,
        error: this.toLogError(error),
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

  private async ensureActorCanAccessCandidate(
    candidateId: string,
    actor: AuditActor,
  ): Promise<void> {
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
  }

  private async findCommentOrThrow(
    candidateId: string,
    commentId: string,
  ): Promise<CandidateCommentEntity> {
    const comment = await this.candidateCommentRepository.findById(
      candidateId,
      commentId,
    );
    if (!comment) {
      throwAppError(
        ErrorCode.CANDIDATE_COMMENT_NOT_FOUND,
        'Candidate comment not found',
        { candidateId, commentId },
      );
    }

    return comment;
  }

  private async ensureActorCanModifyComment(
    comment: CandidateCommentEntity,
    actor: AuditActor,
  ): Promise<void> {
    if (actor.isSuperAdmin || comment.createdBy === actor.id) {
      return;
    }

    const permissionKeys =
      await this.rolePermissionService.getEffectivePermissionKeys(actor.id);
    if (permissionKeys.includes('job_portal.candidates.comments.admin')) {
      return;
    }

    throwAppError(
      ErrorCode.CANDIDATE_COMMENT_ACCESS_DENIED,
      'Only the comment creator or an authorized admin can modify this comment',
      {
        candidateId: comment.candidateId,
        commentId: comment.id,
      },
    );
  }

  private async enrichResponse(
    response: CandidateCommentResponseDto,
  ): Promise<CandidateCommentResponseDto> {
    const [enrichedResponse] = await this.enrichResponses([response]);
    return enrichedResponse;
  }

  private async enrichResponses(
    responses: CandidateCommentResponseDto[],
  ): Promise<CandidateCommentResponseDto[]> {
    if (!responses.length) {
      return [];
    }

    const userIds = this.uniqueIds(
      responses.flatMap((response) => [
        response.createdBy,
        response.updatedBy,
      ]),
    );
    const userNames = await this.userService.findNamesByIds(userIds);
    const userNameById = new Map(
      userNames.map((user) => [user.id, user.fullName]),
    );

    return responses.map((response) => ({
      ...response,
      createdByName: response.createdBy
        ? userNameById.get(response.createdBy)
        : undefined,
      updatedByName: response.updatedBy
        ? userNameById.get(response.updatedBy)
        : undefined,
    }));
  }

  private uniqueIds(values: Array<string | undefined>): string[] {
    return [...new Set(values.filter((value): value is string => Boolean(value)))];
  }

  private toPlainText(value: string): string {
    return value
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  private toLogError(error: unknown): unknown {
    return error instanceof Error
      ? { message: error.message, stack: error.stack }
      : error;
  }
}
