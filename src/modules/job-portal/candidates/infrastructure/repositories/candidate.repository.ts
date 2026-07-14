import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, In, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import {
  CandidateQueryDto,
  CandidateSortBy,
} from '../../dto/candidate-query.dto';
import { CandidateAssignmentEntity } from '../entities/candidate-assignment.entity';
import { CandidateEntity } from '../entities/candidate.entity';
import { CandidateSecureAccessEntity } from '../entities/candidate-secure-access.entity';
import { UserEntity } from '../../../../user/infrastructure/entities/user.entity';

export type CandidateAggregate = {
  candidate: CandidateEntity;
  boardIds: string[];
  assigneeIds: string[];
  candidateAccessUserIds: string[];
};

type CandidateBoardReference = {
  id: string;
  name: string;
};

type CandidateDeleteBlocker = {
  workflow: 'verification' | 'offer' | 'onboarding';
  table: string;
  count: number;
};

type CandidateVisibilityActor = {
  id: string;
  isSuperAdmin?: boolean;
};

@Injectable()
export class CandidateRepository {
  private boardAssigneesTableExists?: boolean;

  private boardsTableExists?: boolean;

  constructor(
    @InjectRepository(CandidateEntity)
    private readonly candidateRepository: Repository<CandidateEntity>,
    @InjectRepository(CandidateAssignmentEntity)
    private readonly assignmentRepository: Repository<CandidateAssignmentEntity>,
    @InjectRepository(CandidateSecureAccessEntity)
    private readonly secureAccessRepository: Repository<CandidateSecureAccessEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async findByEmail(email: string): Promise<CandidateEntity | null> {
    return this.candidateRepository
      .createQueryBuilder('candidate')
      .where('LOWER(candidate.email) = LOWER(:email)', { email })
      .andWhere('candidate.deleted_at IS NULL')
      .getOne();
  }

  async findById(id: string): Promise<CandidateEntity | null> {
    return this.candidateRepository
      .createQueryBuilder('candidate')
      .where('candidate.id = :id', { id })
      .andWhere('candidate.deleted_at IS NULL')
      .getOne();
  }

  async findAll(
    query: CandidateQueryDto,
    actor: CandidateVisibilityActor,
  ): Promise<{ aggregates: CandidateAggregate[]; total: number }> {
    const queryBuilder = this.candidateRepository
      .createQueryBuilder('candidate')
      .leftJoin(
        'jp_jobs',
        'job',
        'job.id = candidate.candidate_applied_for AND job.deleted_at IS NULL',
      );

    queryBuilder.where('candidate.deleted_at IS NULL');

    if (!actor.isSuperAdmin) {
      const hasBoardAssigneesTable = await this.hasBoardAssigneesTable();
      queryBuilder.andWhere(
        new Brackets((visibilityBuilder) => {
          visibilityBuilder
            .where('candidate.created_by = :actorId', { actorId: actor.id })
            .orWhere(
              `EXISTS (
                SELECT 1
                FROM jp_candidate_assignments assignment
                WHERE assignment.candidate_id = candidate.id
                  AND assignment.user_id = :actorId
              )`,
              { actorId: actor.id },
            )
            .orWhere(
              `EXISTS (
                SELECT 1
                FROM jp_candidate_secure_access secure_access
                WHERE secure_access.candidate_id = candidate.id
                  AND secure_access.user_id = :actorId
              )`,
              { actorId: actor.id },
            );

          if (hasBoardAssigneesTable) {
            visibilityBuilder.orWhere(
              `EXISTS (
                SELECT 1
                FROM jp_candidate_assignments assignment
                WHERE assignment.candidate_id = candidate.id
                  AND EXISTS (
                    SELECT 1
                    FROM jp_board_assignees board_assignee
                    WHERE board_assignee.user_id = :actorId
                      AND board_assignee.board_id = assignment.board_id
                    
                  )
              )`,
              { actorId: actor.id },
            );
          }
        }),
      );
    }

    if (query.search) {
      queryBuilder.andWhere(
        `(
          candidate.name ILIKE :search
          OR candidate.email ILIKE :search
          OR candidate.contact ILIKE :search
          OR candidate.current_organization ILIKE :search
          OR candidate.previous_position ILIKE :search
          OR job.name ILIKE :search
        )`,
        {
          search: `%${query.search.trim()}%`,
        },
      );
    }

    if (query.status) {
      queryBuilder.andWhere('candidate.status ILIKE :status', {
        status: query.status.trim(),
      });
    }

    if (query.subStatus) {
      queryBuilder.andWhere('candidate.sub_status ILIKE :subStatus', {
        subStatus: query.subStatus.trim(),
      });
    }

    if (query.candidateAppliedFor) {
      queryBuilder.andWhere(
        'candidate.candidate_applied_for = :candidateAppliedFor',
        {
          candidateAppliedFor: query.candidateAppliedFor,
        },
      );
    }

    if (query.leadSource) {
      queryBuilder.andWhere('candidate.lead_source ILIKE :leadSource', {
        leadSource: query.leadSource.trim(),
      });
    }

    if (query.experienceMin !== undefined) {
      queryBuilder.andWhere('candidate.experience >= :experienceMin', {
        experienceMin: query.experienceMin,
      });
    }

    if (query.experienceMax !== undefined) {
      queryBuilder.andWhere('candidate.experience <= :experienceMax', {
        experienceMax: query.experienceMax,
      });
    }

    if (query.currentJobLocation) {
      queryBuilder.andWhere(
        'candidate.current_job_location ILIKE :currentJobLocation',
        {
          currentJobLocation: `%${query.currentJobLocation.trim()}%`,
        },
      );
    }

    if (query.previousPosition) {
      queryBuilder.andWhere(
        'candidate.previous_position ILIKE :previousPosition',
        {
          previousPosition: `%${query.previousPosition.trim()}%`,
        },
      );
    }

    if (query.assignedUserId) {
      queryBuilder.andWhere(
        `EXISTS (
          SELECT 1
          FROM jp_candidate_assignments assignment_filter
          WHERE assignment_filter.candidate_id = candidate.id
            AND assignment_filter.user_id = :assignedUserId
        )`,
        { assignedUserId: query.assignedUserId },
      );
    }

    if (query.boardId) {
      queryBuilder.andWhere(
        `EXISTS (
          SELECT 1
          FROM jp_candidate_assignments assignment_filter
          WHERE assignment_filter.candidate_id = candidate.id
            AND assignment_filter.board_id = :boardId
        )`,
        { boardId: query.boardId },
      );
    }

    if (query.candidateAccessUserId) {
      queryBuilder.andWhere(
        `EXISTS (
          SELECT 1
          FROM jp_candidate_secure_access secure_access_filter
          WHERE secure_access_filter.candidate_id = candidate.id
            AND secure_access_filter.user_id = :candidateAccessUserId
        )`,
        { candidateAccessUserId: query.candidateAccessUserId },
      );
    }

    if (query.createdFrom) {
      queryBuilder.andWhere('candidate.created_at >= :createdFrom', {
        createdFrom: query.createdFrom,
      });
    }

    if (query.createdTo) {
      queryBuilder.andWhere('candidate.created_at <= :createdTo', {
        createdTo: query.createdTo,
      });
    }

    const sortColumnMap: Record<CandidateSortBy, string> = {
      [CandidateSortBy.NAME]: 'candidate.name',
      [CandidateSortBy.EMAIL]: 'candidate.email',
      [CandidateSortBy.EXPERIENCE]: 'candidate.experience',
      [CandidateSortBy.CURRENT_CTC]: 'candidate.currentCTC',
      [CandidateSortBy.EXPECTED_CTC]: 'candidate.expectedCTC',
      [CandidateSortBy.STATUS]: 'candidate.status',
      [CandidateSortBy.CREATED_AT]: 'candidate.createdAt',
      [CandidateSortBy.UPDATED_AT]: 'candidate.updatedAt',
    };

    const offset = (query.page - 1) * query.limit;
    const [entities, total] = await queryBuilder
      .orderBy(sortColumnMap[query.sortBy], query.sortOrder)
      .addOrderBy('candidate.id', 'DESC')
      .take(query.limit)
      .skip(offset)
      .getManyAndCount();

    const aggregates = await this.toAggregates(entities);
    return { aggregates, total };
  }

  async create(
    entity: CandidateEntity,
    assigneeIds: string[],
    candidateAccessUserIds: string[],
    assignmentBoardId?: string,
  ): Promise<CandidateAggregate> {
    return this.dataSource.transaction(async (manager) => {
      const candidateRepository = manager.getRepository(CandidateEntity);
      const assignmentRepository = manager.getRepository(
        CandidateAssignmentEntity,
      );
      const secureAccessRepository = manager.getRepository(
        CandidateSecureAccessEntity,
      );

      const savedCandidate = await candidateRepository.save(entity);

      if (assigneeIds.length) {
        await assignmentRepository.save(
          assigneeIds.map((userId) => {
            const assignment = new CandidateAssignmentEntity();
            assignment.candidateId = savedCandidate.id;
            assignment.userId = userId;
            assignment.boardId = assignmentBoardId!;
            assignment.assignedAt = new Date();
            assignment.assignedBy = entity.createdBy;
            return assignment;
          }),
        );
      }

      if (candidateAccessUserIds.length) {
        await secureAccessRepository.save(
          candidateAccessUserIds.map((userId) => {
            const access = new CandidateSecureAccessEntity();
            access.candidateId = savedCandidate.id;
            access.userId = userId;
            access.grantedAt = new Date();
            access.grantedBy = entity.createdBy;
            return access;
          }),
        );
      }

      return {
        candidate: savedCandidate,
        boardIds: assignmentBoardId ? [assignmentBoardId] : [],
        assigneeIds,
        candidateAccessUserIds,
      };
    });
  }

  async update(
    candidateId: string,
    partial: Partial<CandidateEntity>,
    options?: {
      candidateAccessUserIds?: string[];
    },
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const candidateRepository = manager.getRepository(CandidateEntity);
      const secureAccessRepository = manager.getRepository(
        CandidateSecureAccessEntity,
      );

      await candidateRepository.update(
        candidateId,
        partial as QueryDeepPartialEntity<CandidateEntity>,
      );

      if (options?.candidateAccessUserIds !== undefined) {
        await secureAccessRepository.delete({ candidateId });

        if (options.candidateAccessUserIds.length) {
          await secureAccessRepository.save(
            options.candidateAccessUserIds.map((userId) => {
              const access = new CandidateSecureAccessEntity();
              access.candidateId = candidateId;
              access.userId = userId;
              access.grantedAt = new Date();
              access.grantedBy = partial.updatedBy;
              return access;
            }),
          );
        }
      }
    });
  }

  async findExistingSecureAccessUserIds(
    candidateId: string,
    userIds: string[],
  ): Promise<string[]> {
    if (!userIds.length) {
      return [];
    }

    const records = await this.secureAccessRepository.find({
      select: { userId: true },
      where: {
        candidateId,
        userId: In(userIds),
      },
    });

    return records.map((record) => record.userId);
  }

  async grantSecureAccess(
    candidateId: string,
    userIds: string[],
    grantedBy: string,
  ): Promise<CandidateSecureAccessEntity[]> {
    const grantedAt = new Date();

    return this.secureAccessRepository.save(
      userIds.map((userId) => {
        const access = new CandidateSecureAccessEntity();
        access.candidateId = candidateId;
        access.userId = userId;
        access.grantedAt = grantedAt;
        access.grantedBy = grantedBy;
        return access;
      }),
    );
  }

  async findSecureAccessByCandidateId(
    candidateId: string,
  ): Promise<CandidateSecureAccessEntity[]> {
    return this.secureAccessRepository.find({
      where: { candidateId },
      order: { grantedAt: 'ASC', userId: 'ASC' },
    });
  }

  async replaceSecureAccess(
    candidateId: string,
    userIds: string[],
    grantedBy: string,
  ): Promise<CandidateSecureAccessEntity[]> {
    return this.dataSource.transaction(async (manager) => {
      const secureAccessRepository = manager.getRepository(
        CandidateSecureAccessEntity,
      );

      await secureAccessRepository.delete({ candidateId });

      if (!userIds.length) {
        return [];
      }

      const grantedAt = new Date();
      return secureAccessRepository.save(
        userIds.map((userId) => {
          const access = new CandidateSecureAccessEntity();
          access.candidateId = candidateId;
          access.userId = userId;
          access.grantedAt = grantedAt;
          access.grantedBy = grantedBy;
          return access;
        }),
      );
    });
  }

  async softDelete(candidateId: string, deletedBy: string): Promise<void> {
    await this.candidateRepository.update(candidateId, { deletedBy });
    await this.candidateRepository.softDelete(candidateId);
  }

  async findAggregateById(id: string): Promise<CandidateAggregate | null> {
    const entity = await this.findById(id);
    if (!entity) {
      return null;
    }

    const [aggregate] = await this.toAggregates([entity]);
    return aggregate ?? null;
  }

  async canActorAccessCandidate(
    candidateId: string,
    actor: CandidateVisibilityActor,
  ): Promise<boolean> {
    if (actor.isSuperAdmin) {
      return true;
    }

    const hasBoardAssigneesTable = await this.hasBoardAssigneesTable();
    const queryBuilder = this.candidateRepository
      .createQueryBuilder('candidate')
      .where('candidate.id = :candidateId', { candidateId })
      .andWhere('candidate.deleted_at IS NULL')
      .andWhere(
        new Brackets((visibilityBuilder) => {
          visibilityBuilder
            .where('candidate.created_by = :actorId', { actorId: actor.id })
            .orWhere(
              `EXISTS (
                SELECT 1
                FROM jp_candidate_assignments assignment
                WHERE assignment.candidate_id = candidate.id
                  AND assignment.user_id = :actorId
              )`,
              { actorId: actor.id },
            )
            .orWhere(
              `EXISTS (
                SELECT 1
                FROM jp_candidate_secure_access secure_access
                WHERE secure_access.candidate_id = candidate.id
                  AND secure_access.user_id = :actorId
              )`,
              { actorId: actor.id },
            );

          if (hasBoardAssigneesTable) {
            visibilityBuilder.orWhere(
              `EXISTS (
                SELECT 1
                FROM jp_candidate_assignments assignment
                WHERE assignment.candidate_id = candidate.id
                  AND EXISTS (
                    SELECT 1
                    FROM jp_board_assignees board_assignee
                    WHERE board_assignee.user_id = :actorId
                      AND board_assignee.board_id = assignment.board_id
                      
                  )
              )`,
              { actorId: actor.id },
            );
          }
        }),
      );

    return (await queryBuilder.getCount()) > 0;
  }

  async hasSecureCandidateAccess(
    candidateId: string,
    userId: string,
  ): Promise<boolean> {
    const [result] = await this.dataSource.query(
      `
        SELECT (
          EXISTS (
            SELECT 1
            FROM "jp_candidate_secure_access" candidate_access
            WHERE candidate_access."candidate_id" = $1
              AND candidate_access."user_id" = $2
          )
          OR (
            EXISTS (
              SELECT 1
              FROM information_schema.tables
              WHERE table_schema = 'public'
                AND table_name = 'jp_board_assignees'
            )
            AND EXISTS (
              SELECT 1
              FROM "jp_candidate_assignments" assignment
              INNER JOIN "jp_board_assignees" board_assignee
                ON board_assignee."board_id" = assignment."board_id"
               AND board_assignee."user_id" = $2
              WHERE assignment."candidate_id" = $1
                AND board_assignee."has_secure_access" = true
            )
          )
        ) AS "hasAccess"
      `,
      [candidateId, userId],
    );

    return result?.hasAccess === true;
  }

  async findCandidateIdsWithSecureAccess(
    candidateIds: string[],
    actor: CandidateVisibilityActor,
  ): Promise<Set<string>> {
    const uniqueCandidateIds = [...new Set(candidateIds.filter(Boolean))];
    if (uniqueCandidateIds.length === 0) {
      return new Set();
    }

    if (actor.isSuperAdmin) {
      return new Set(uniqueCandidateIds);
    }

    const hasBoardAssigneesTable = await this.hasBoardAssigneesTable();
    const rows = (await this.dataSource.query(
      `
        SELECT DISTINCT secure_candidates."candidate_id" AS "candidateId"
        FROM (
          SELECT candidate_access."candidate_id"
          FROM "jp_candidate_secure_access" candidate_access
          WHERE candidate_access."candidate_id" = ANY($1::uuid[])
            AND candidate_access."user_id" = $2
          ${
            hasBoardAssigneesTable
              ? `
          UNION
          SELECT assignment."candidate_id"
          FROM "jp_candidate_assignments" assignment
          INNER JOIN "jp_board_assignees" board_assignee
            ON board_assignee."board_id" = assignment."board_id"
           AND board_assignee."user_id" = $2
          WHERE assignment."candidate_id" = ANY($1::uuid[])
            AND board_assignee."has_secure_access" = true
          `
              : ''
          }
        ) secure_candidates
      `,
      [uniqueCandidateIds, actor.id],
    )) as Array<{ candidateId: string }>;

    return new Set(rows.map((row) => row.candidateId));
  }

  async findActiveWorkflowDeleteBlockers(
    candidateId: string,
  ): Promise<CandidateDeleteBlocker[]> {
    const workflowTableCandidates: Array<{
      workflow: CandidateDeleteBlocker['workflow'];
      table: string;
    }> = [
      { workflow: 'verification', table: 'jp_candidate_verifications' },
      { workflow: 'verification', table: 'candidate_verifications' },
      { workflow: 'verification', table: 'verifications' },
      { workflow: 'offer', table: 'jp_candidate_offers' },
      { workflow: 'offer', table: 'candidate_offers' },
      { workflow: 'offer', table: 'offers' },
      { workflow: 'onboarding', table: 'jp_candidate_onboardings' },
      { workflow: 'onboarding', table: 'candidate_onboardings' },
      { workflow: 'onboarding', table: 'onboardings' },
    ];

    const blockers: CandidateDeleteBlocker[] = [];

    for (const workflowTable of workflowTableCandidates) {
      if (!(await this.hasTable(workflowTable.table))) {
        continue;
      }

      const candidateIdColumn = await this.findFirstExistingColumn(
        workflowTable.table,
        ['candidate_id', 'candidateId'],
      );

      if (!candidateIdColumn) {
        continue;
      }

      const deletedAtColumn = await this.findFirstExistingColumn(
        workflowTable.table,
        ['deleted_at', 'deletedAt'],
      );
      const statusColumn = await this.findFirstExistingColumn(
        workflowTable.table,
        ['status', 'workflow_status', 'state'],
      );
      const completedAtColumn = await this.findFirstExistingColumn(
        workflowTable.table,
        ['completed_at', 'completedAt'],
      );

      const conditions = [`"${candidateIdColumn}" = $1`];
      if (deletedAtColumn) {
        conditions.push(`"${deletedAtColumn}" IS NULL`);
      }
      if (completedAtColumn) {
        conditions.push(`"${completedAtColumn}" IS NULL`);
      }
      if (statusColumn) {
        conditions.push(
          `COALESCE(LOWER("${statusColumn}"::text), '') NOT IN ('cancelled', 'canceled', 'closed', 'completed', 'deleted', 'inactive', 'rejected', 'withdrawn')`,
        );
      }

      const [result] = await this.dataSource.query(
        `
          SELECT COUNT(*)::int AS count
          FROM "${workflowTable.table}"
          WHERE ${conditions.join(' AND ')}
        `,
        [candidateId],
      );

      if ((result?.count ?? 0) > 0) {
        blockers.push({
          workflow: workflowTable.workflow,
          table: workflowTable.table,
          count: result.count,
        });
      }
    }

    return blockers;
  }

  async findBoardNamesByIds(boardIds: string[]): Promise<CandidateBoardReference[]> {
    const uniqueBoardIds = [...new Set(boardIds.filter(Boolean))];
    if (!uniqueBoardIds.length || !(await this.hasBoardsTable())) {
      return [];
    }

    try {
      const rows = await this.dataSource.query(
        `
          SELECT board.id::text AS id, board.name AS name
          FROM jp_boards board
          WHERE board.id::text = ANY($1::text[])
        `,
        [uniqueBoardIds],
      );

      return rows.map((row: CandidateBoardReference) => ({
        id: row.id,
        name: row.name,
      }));
    } catch {
      return [];
    }
  }

  async findExistingAssignedUserIds(
    candidateId: string,
    boardId: string,
    userIds: string[],
  ): Promise<Set<string>> {
    if (!userIds.length) {
      return new Set();
    }

    const existingAssignments = await this.assignmentRepository.find({
      select: { userId: true },
      where: { candidateId, boardId, userId: In(userIds) },
    });

    return new Set(existingAssignments.map((assignment) => assignment.userId));
  }

  async findAssignmentsByCandidateAndBoard(
    candidateId: string,
    boardId: string,
  ): Promise<CandidateAssignmentEntity[]> {
    return this.assignmentRepository.find({
      where: { candidateId, boardId },
      order: { assignedAt: 'ASC', userId: 'ASC' },
    });
  }

  async findAssignmentsByCandidate(
    candidateId: string,
  ): Promise<CandidateAssignmentEntity[]> {
    return this.assignmentRepository.find({
      where: { candidateId },
      order: { boardId: 'ASC', assignedAt: 'ASC', userId: 'ASC' },
    });
  }

  async insertAssignmentsTransactionally(
    assignments: Array<{
      candidateId: string;
      boardId: string;
      userId: string;
      assignedAt: Date;
      assignedBy: string;
    }>,
  ): Promise<CandidateAssignmentEntity[]> {
    if (!assignments.length) {
      return [];
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(CandidateAssignmentEntity);
      return repository.save(
        assignments.map((assignment) => {
          const entity = new CandidateAssignmentEntity();
          entity.candidateId = assignment.candidateId;
          entity.boardId = assignment.boardId;
          entity.userId = assignment.userId;
          entity.assignedAt = assignment.assignedAt;
          entity.assignedBy = assignment.assignedBy;
          return entity;
        }),
      );
    });
  }

  async replaceAssignmentsTransactionally(options: {
    candidateId: string;
    boardId: string;
    nextBoardId: string;
    userIdsToRemove: string[];
    assignmentsToAdd: Array<{
      candidateId: string;
      boardId: string;
      userId: string;
      assignedAt: Date;
      assignedBy: string;
    }>;
  }): Promise<CandidateAssignmentEntity[]> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(CandidateAssignmentEntity);

      if (options.boardId !== options.nextBoardId) {
        await repository.delete({
          candidateId: options.candidateId,
          boardId: options.boardId,
        });
      } else if (options.userIdsToRemove.length) {
        await repository.delete({
          candidateId: options.candidateId,
          boardId: options.boardId,
          userId: In(options.userIdsToRemove),
        });
      }

      if (options.assignmentsToAdd.length) {
        await repository.save(
          options.assignmentsToAdd.map((assignment) => {
            const entity = new CandidateAssignmentEntity();
            entity.candidateId = assignment.candidateId;
            entity.boardId = assignment.boardId;
            entity.userId = assignment.userId;
            entity.assignedAt = assignment.assignedAt;
            entity.assignedBy = assignment.assignedBy;
            return entity;
          }),
        );
      }

      return repository.find({
        where: {
          candidateId: options.candidateId,
          boardId: options.nextBoardId,
        },
        order: { assignedAt: 'ASC', userId: 'ASC' },
      });
    });
  }

  async findActiveUsersByIds(userIds: string[]): Promise<UserEntity[]> {
    if (!userIds.length) {
      return [];
    }

    return this.dataSource.getRepository(UserEntity).find({
      where: { id: In(userIds) },
    });
  }

  private async toAggregates(
    entities: CandidateEntity[],
  ): Promise<CandidateAggregate[]> {
    if (!entities.length) {
      return [];
    }

    const candidateIds = entities.map((entity) => entity.id);
    const [assignments, secureAccess] = await Promise.all([
      this.assignmentRepository.find({
        select: { candidateId: true, userId: true, boardId: true },
        where: { candidateId: In(candidateIds) },
      }),
      this.secureAccessRepository.find({
        select: { candidateId: true, userId: true },
        where: { candidateId: In(candidateIds) },
      }),
    ]);

    const assigneeIdsByCandidateId = new Map<string, string[]>();
    const secureAccessIdsByCandidateId = new Map<string, string[]>();
    const boardIdsByCandidateId = new Map<string, string[]>();

    for (const assignment of assignments) {
      const assigneeIds = assigneeIdsByCandidateId.get(assignment.candidateId) ?? [];
      if (!assigneeIds.includes(assignment.userId)) {
        assigneeIds.push(assignment.userId);
      }
      assigneeIdsByCandidateId.set(assignment.candidateId, assigneeIds);
      const boardIds = boardIdsByCandidateId.get(assignment.candidateId) ?? [];
      if (assignment.boardId && !boardIds.includes(assignment.boardId)) {
        boardIds.push(assignment.boardId);
      }
      boardIdsByCandidateId.set(assignment.candidateId, boardIds);
    }

    for (const access of secureAccess) {
      const candidateAccessIds =
        secureAccessIdsByCandidateId.get(access.candidateId) ?? [];
      candidateAccessIds.push(access.userId);
      secureAccessIdsByCandidateId.set(access.candidateId, candidateAccessIds);
    }

    return entities.map((entity) => ({
      candidate: entity,
      boardIds: boardIdsByCandidateId.get(entity.id) ?? [],
      assigneeIds: assigneeIdsByCandidateId.get(entity.id) ?? [],
      candidateAccessUserIds: secureAccessIdsByCandidateId.get(entity.id) ?? [],
    }));
  }

  private async hasBoardAssigneesTable(): Promise<boolean> {
    if (this.boardAssigneesTableExists !== undefined) {
      return this.boardAssigneesTableExists;
    }

    this.boardAssigneesTableExists = await this.hasTable('jp_board_assignees');
    return this.boardAssigneesTableExists;
  }

  private async hasBoardsTable(): Promise<boolean> {
    if (this.boardsTableExists !== undefined) {
      return this.boardsTableExists;
    }

    this.boardsTableExists = await this.hasTable('jp_boards');
    return this.boardsTableExists;
  }

  private async hasTable(tableName: string): Promise<boolean> {
    const [result] = await this.dataSource.query(
      'SELECT to_regclass($1) AS table_name',
      [`public.${tableName}`],
    );

    return Boolean(result?.table_name);
  }

  private async findFirstExistingColumn(
    tableName: string,
    columnNames: string[],
  ): Promise<string | null> {
    const [result] = await this.dataSource.query(
      `
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = $1
          AND column_name = ANY($2::text[])
        ORDER BY array_position($2::text[], column_name)
        LIMIT 1
      `,
      [tableName, columnNames],
    );

    return result?.column_name ?? null;
  }
}
