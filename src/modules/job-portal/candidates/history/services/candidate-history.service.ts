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
import { UserService } from '../../../../user/services/user.service';
import { JobOpeningRepository } from '../../../job-openings/infrastructure/repositories/job-opening.repository';
import { CandidateRepository } from '../../infrastructure/repositories/candidate.repository';
import { CandidateHistoryQueryDto } from '../dto/candidate-history-query.dto';
import { CandidateHistoryResponseDto } from '../dto/candidate-history-response.dto';
import { CreateCandidateHistoryDto } from '../dto/create-candidate-history.dto';
import { CandidateHistoryEntity } from '../infrastructure/entities/candidate-history.entity';
import { CandidateHistoryRepository } from '../infrastructure/repositories/candidate-history.repository';
import { CandidateHistoryMapper } from '../mapper/candidate-history.mapper';

type HistoryValueLookupType = 'user' | 'board' | 'job';

export type CandidateHistoryLogInput = {
  candidateId: string;
  action: string;
  oldValue?: string;
  newValue?: string;
  actor: AuditActor;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SUPER_ADMIN_ONLY_HISTORY_ACTIONS = new Set([
  'current ctc updated',
  'expected ctc updated',
  'notice period updated',
]);

@Injectable()
export class CandidateHistoryService {
  constructor(
    private readonly candidateRepository: CandidateRepository,
    private readonly candidateHistoryRepository: CandidateHistoryRepository,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
    private readonly jobOpeningRepository: JobOpeningRepository,
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: WinstonLogger,
  ) {}

  async create(
    candidateId: string,
    dto: CreateCandidateHistoryDto,
    actor: AuditActor,
  ): Promise<CandidateHistoryResponseDto> {
    try {
      await this.ensureCandidateExists(candidateId);

      const action = dto.action.trim();
      const resolvedValues = await this.resolveHistoryDisplayValues(
        dto.oldValue,
        dto.newValue,
      );

      const entity = new CandidateHistoryEntity();
      entity.candidateId = candidateId;
      entity.action = action;
      entity.oldValue = resolvedValues.oldValue;
      entity.newValue = resolvedValues.newValue;
      entity.createdBy = actor.id;
      entity.updatedBy = actor.id;

      const savedHistory = await this.candidateHistoryRepository.create(entity);
      const response = await this.enrichResponse(
        CandidateHistoryMapper.toResponse(savedHistory),
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal',
        entityType: 'candidate_history',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      this.logger.info('Candidate history event created', {
        module: 'job_portal',
        entityType: 'candidate_history',
        entityId: response.id,
        candidateId,
        action: response.action,
        actorUserId: actor.id,
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to create candidate history event', {
        module: 'job_portal',
        entityType: 'candidate_history',
        candidateId,
        actorUserId: actor.id,
        payload: dto,
        error: this.toLogError(error),
      });
      throw error;
    }
  }

  async logHistory(input: CandidateHistoryLogInput): Promise<void> {
    try {
      const action = input.action.trim();
      const resolvedValues = await this.resolveHistoryDisplayValues(
        input.oldValue,
        input.newValue,
      );

      const entity = new CandidateHistoryEntity();
      entity.candidateId = input.candidateId;
      entity.action = action;
      entity.oldValue = resolvedValues.oldValue;
      entity.newValue = resolvedValues.newValue;
      entity.createdBy = input.actor.id;
      entity.updatedBy = input.actor.id;

      const savedHistory = await this.candidateHistoryRepository.create(entity);

      this.logger.info('Candidate history event logged', {
        module: 'job_portal',
        entityType: 'candidate_history',
        entityId: savedHistory.id,
        candidateId: input.candidateId,
        action,
        actorUserId: input.actor.id,
      });
    } catch (error) {
      this.logger.error('Failed to log candidate history event', {
        module: 'job_portal',
        entityType: 'candidate_history',
        candidateId: input.candidateId,
        action: input.action,
        actorUserId: input.actor.id,
        error: this.toLogError(error),
      });
      throw error;
    }
  }

  async findAllByCandidateId(
    candidateId: string,
    query: CandidateHistoryQueryDto,
    actor: AuditActor,
  ): Promise<CandidateHistoryResponseDto[]> {
    try {
      await this.ensureCandidateExists(candidateId);

      const historyEvents =
        await this.candidateHistoryRepository.findAllByCandidateId(
          candidateId,
          query,
        );
      const visibleHistoryEvents = this.filterHistoryEventsForActor(
        historyEvents,
        actor,
      );
      const response = await this.enrichResponses(
        visibleHistoryEvents.map((history) =>
          CandidateHistoryMapper.toResponse(history),
        ),
      );

      this.logger.info('Candidate history events retrieved', {
        module: 'job_portal',
        entityType: 'candidate_history',
        candidateId,
        actorUserId: actor.id,
        total: response.length,
        filters: this.toLogFilters(query),
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to retrieve candidate history events', {
        module: 'job_portal',
        entityType: 'candidate_history',
        candidateId,
        actorUserId: actor.id,
        query,
        error: this.toLogError(error),
      });
      throw error;
    }
  }

  async findAll(
    query: CandidateHistoryQueryDto,
    actor: AuditActor,
  ): Promise<CandidateHistoryResponseDto[]> {
    try {
      const historyEvents = await this.candidateHistoryRepository.findAll(query);
      const visibleHistoryEvents = this.filterHistoryEventsForActor(
        historyEvents,
        actor,
      );
      const response = await this.enrichResponses(
        visibleHistoryEvents.map((history) =>
          CandidateHistoryMapper.toResponse(history),
        ),
      );

      this.logger.info('Candidate history events retrieved across job portal', {
        module: 'job_portal',
        entityType: 'candidate_history',
        actorUserId: actor.id,
        total: response.length,
        filters: this.toLogFilters(query),
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to retrieve candidate history events across job portal', {
        module: 'job_portal',
        entityType: 'candidate_history',
        actorUserId: actor.id,
        query,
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

  private async enrichResponse(
    response: CandidateHistoryResponseDto,
  ): Promise<CandidateHistoryResponseDto> {
    const [enrichedResponse] = await this.enrichResponses([response]);
    return enrichedResponse;
  }

  private async enrichResponses(
    responses: CandidateHistoryResponseDto[],
  ): Promise<CandidateHistoryResponseDto[]> {
    if (!responses.length) {
      return [];
    }

    const userIds = this.uniqueIds(
      responses.flatMap((response) => [
        response.createdBy,
        response.updatedBy,
        response.deletedBy,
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

  private filterHistoryEventsForActor(
    historyEvents: CandidateHistoryEntity[],
    actor: AuditActor,
  ): CandidateHistoryEntity[] {
    if (actor.isSuperAdmin) {
      return historyEvents;
    }

    return historyEvents.filter(
      (history) =>
        !SUPER_ADMIN_ONLY_HISTORY_ACTIONS.has(this.normalizeAction(history.action)),
    );
  }

  private normalizeAction(action: string): string {
    return action.trim().toLowerCase();
  }

  private uniqueIds(values: Array<string | undefined>): string[] {
    return [...new Set(values.filter((value): value is string => Boolean(value)))];
  }

  private async resolveHistoryDisplayValues(
    oldValue?: string,
    newValue?: string,
  ): Promise<{ oldValue?: string; newValue?: string }> {
    const oldTokens = this.parseHistoryValueTokens(oldValue);
    const newTokens = this.parseHistoryValueTokens(newValue);
    const ids = this.uniqueIds(
      [...oldTokens, ...newTokens].filter((token) => UUID_PATTERN.test(token)),
    );

    if (!ids.length) {
      return {
        oldValue: oldValue?.trim(),
        newValue: newValue?.trim(),
      };
    }

    const [userNames, boards, jobOpenings] = await Promise.all([
      this.userService.findNamesByIds(ids),
      this.candidateRepository.findBoardNamesByIds(ids),
      this.jobOpeningRepository.findByIds(ids),
    ]);

    const lookupMaps: Record<HistoryValueLookupType, Map<string, string>> = {
      user: new Map(userNames.map((user) => [user.id, user.fullName])),
      board: new Map(boards.map((board) => [board.id, board.name])),
      job: new Map(jobOpenings.map((jobOpening) => [jobOpening.id, jobOpening.name])),
    };
    const lookupOrder: HistoryValueLookupType[] = ['user', 'board', 'job'];

    return {
      oldValue: this.resolveHistoryValueTokens(oldTokens, lookupMaps, lookupOrder),
      newValue: this.resolveHistoryValueTokens(newTokens, lookupMaps, lookupOrder),
    };
  }

  private parseHistoryValueTokens(value?: string): string[] {
    const trimmedValue = value?.trim();
    if (!trimmedValue) {
      return [];
    }

    return trimmedValue
      .split(',')
      .map((token) => token.trim())
      .filter(Boolean);
  }

  private resolveHistoryValueTokens(
    tokens: string[],
    lookupMaps: Record<HistoryValueLookupType, Map<string, string>>,
    lookupOrder: HistoryValueLookupType[],
  ): string | undefined {
    if (!tokens.length) {
      return undefined;
    }

    return tokens
      .map((token) => this.resolveHistoryValueToken(token, lookupMaps, lookupOrder))
      .join(', ');
  }

  private resolveHistoryValueToken(
    token: string,
    lookupMaps: Record<HistoryValueLookupType, Map<string, string>>,
    lookupOrder: HistoryValueLookupType[],
  ): string {
    if (!UUID_PATTERN.test(token)) {
      return token;
    }

    for (const lookupType of lookupOrder) {
      const displayName = lookupMaps[lookupType].get(token);
      if (displayName) {
        return displayName;
      }
    }

    return token;
  }

  private toLogFilters(query: CandidateHistoryQueryDto): Record<string, unknown> {
    return {
      action: query.action,
      createdBy: query.createdBy,
      createdAt: query.createdAt,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    };
  }

  private toLogError(error: unknown): unknown {
    return error instanceof Error
      ? { message: error.message, stack: error.stack }
      : error;
  }
}
