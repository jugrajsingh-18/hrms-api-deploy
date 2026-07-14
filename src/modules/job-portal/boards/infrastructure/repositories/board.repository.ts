import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { UserEntity } from '../../../../user/infrastructure/entities/user.entity';
import { BoardAssigneeEntity } from '../../assignees/infrastructure/entities/board-assignee.entity';
import type { BoardAssigneeListItem } from '../../assignees/infrastructure/repositories/board-assignee.repository';
import { BoardQueryDto, BoardSortBy } from '../../dto/board-query.dto';
import { BoardEntity } from '../entities/board.entity';

type BoardAuditNameRaw = {
  createdByName?: string | null;
  updatedByName?: string | null;
  deletedByName?: string | null;
};

type BoardEntityWithAuditNames = BoardEntity & {
  createdByName?: string;
  updatedByName?: string;
  deletedByName?: string;
  assignees?: BoardAssigneeListItem[];
  boardtotalassigneecount?: number;
  boardsecureassigneetotalcount?: number;
};

type BoardListSummaryRaw = {
  boardenabledcount?: string | number | null;
  boardassignedcandiates?: string | number | null;
};

type BoardAssigneeForBoardsRaw = {
  boardId: string;
  userId: string;
  userName: string;
  workEmail: string;
  employeeCode?: string | null;
  hasSecureAccess: boolean;
  assignedAt: Date;
  assignedBy: string;
  assignedByName?: string | null;
};

export type BoardListSummary = {
  boardenabledcount: number;
  boardassignedcandiates: number;
};

const BOARD_SORT_COLUMNS: Record<BoardSortBy, string> = {
  [BoardSortBy.NAME]: 'boards.name',
  [BoardSortBy.ASSIGNED_CANDIDATE_COUNT]: 'boards.assignedCandidateCount',
  [BoardSortBy.IS_ENABLED]: 'boards.isEnabled',
  [BoardSortBy.CREATED_AT]: 'boards.createdAt',
  [BoardSortBy.UPDATED_AT]: 'boards.updatedAt',
};

@Injectable()
export class BoardRepository {
  constructor(
    @InjectRepository(BoardEntity)
    private readonly repository: Repository<BoardEntity>,
    @InjectRepository(BoardAssigneeEntity)
    private readonly assigneeRepository: Repository<BoardAssigneeEntity>,
  ) {}

  async create(entity: BoardEntity): Promise<BoardEntity> {
    const savedBoard = await this.repository.save(entity);
    return (await this.findById(savedBoard.id)) ?? savedBoard;
  }

  async findAll(
    query: BoardQueryDto,
    actorUserId: string,
  ): Promise<{
    entities: BoardEntity[];
    total: number;
    summary: BoardListSummary;
  }> {
    const queryBuilder = this.withAuditUserNames(
      this.repository.createQueryBuilder('boards'),
    );
    const search = query.search?.trim();

    if (search) {
      queryBuilder.andWhere('boards.name ILIKE :search', {
        search: `%${search}%`,
      });
    }
    if (query.isEnabled !== undefined) {
      queryBuilder.andWhere('boards.is_enabled = :isEnabled', {
        isEnabled: query.isEnabled,
      });
    }
    if (query.hasSecureAccess !== undefined) {
      queryBuilder.innerJoin(
        'jp_board_assignees',
        'boardAssignees',
        [
          'boardAssignees.board_id = boards.id',
          'boardAssignees.user_id = :actorUserId',
          'boardAssignees.has_secure_access = :hasSecureAccess',
        ].join(' AND '),
        {
          actorUserId,
          hasSecureAccess: query.hasSecureAccess,
        },
      );
    }
    if (query.createdFrom) {
      queryBuilder.andWhere('boards.created_at >= :createdFrom', {
        createdFrom: query.createdFrom,
      });
    }
    if (query.createdTo) {
      queryBuilder.andWhere('boards.created_at <= :createdTo', {
        createdTo: query.createdTo,
      });
    }

    const offset = (query.page - 1) * query.limit;

    const total = await queryBuilder.clone().getCount();
    const summary = await this.getListSummary();
    const { entities, raw } = await queryBuilder
      .orderBy(BOARD_SORT_COLUMNS[query.sortBy], query.sortOrder)
      .addOrderBy('boards.id', 'ASC')
      .take(query.limit)
      .skip(offset)
      .getRawAndEntities();

    const mappedEntities = this.mapAuditUserNames(
      entities,
      raw as BoardAuditNameRaw[],
    );

    await this.attachAssignees(mappedEntities);

    return {
      entities: mappedEntities,
      total,
      summary,
    };
  }

  async findById(id: string): Promise<BoardEntity | null> {
    const { entities, raw } = await this.withAuditUserNames(
      this.repository.createQueryBuilder('boards'),
    )
      .where('boards.id = :id', { id })
      .andWhere('boards.deleted_at IS NULL')
      .getRawAndEntities();

    const mappedEntities = this.mapAuditUserNames(
      entities,
      raw as BoardAuditNameRaw[],
    );
    await this.attachAssignees(mappedEntities);

    return mappedEntities[0] ?? null;
  }

  async findByName(
    name: string,
    excludedBoardId?: string,
  ): Promise<BoardEntity | null> {
    const queryBuilder = this.repository
      .createQueryBuilder('boards')
      .where('LOWER(boards.name) = LOWER(:name)', { name })
      .andWhere('boards.deleted_at IS NULL');

    if (excludedBoardId) {
      queryBuilder.andWhere('boards.id != :excludedBoardId', {
        excludedBoardId,
      });
    }

    return queryBuilder.getOne();
  }

  async update(boardId: string, partial: Partial<BoardEntity>): Promise<void> {
    await this.repository.update(
      boardId,
      partial as QueryDeepPartialEntity<BoardEntity>,
    );
  }

  async softDelete(boardId: string, deletedBy: string): Promise<void> {
    await this.repository.update(boardId, { deletedBy });
    await this.repository.softDelete(boardId);
  }

  private withAuditUserNames(
    queryBuilder: SelectQueryBuilder<BoardEntity>,
  ): SelectQueryBuilder<BoardEntity> {
    return queryBuilder
      .leftJoin(
        UserEntity,
        'createdUser',
        'createdUser.id = boards.created_by',
      )
      .leftJoin(
        UserEntity,
        'updatedUser',
        'updatedUser.id = boards.updated_by',
      )
      .leftJoin(
        UserEntity,
        'deletedUser',
        'deletedUser.id = boards.deleted_by',
      )
      .addSelect(this.auditNameSelect('createdUser'), 'createdByName')
      .addSelect(this.auditNameSelect('updatedUser'), 'updatedByName')
      .addSelect(this.auditNameSelect('deletedUser'), 'deletedByName');
  }

  private auditNameSelect(alias: string): string {
    return `NULLIF(BTRIM(CONCAT(${alias}.first_name, ' ', ${alias}.last_name)), '')`;
  }

  private mapAuditUserNames(
    entities: BoardEntity[],
    rawRows: BoardAuditNameRaw[],
  ): BoardEntityWithAuditNames[] {
    return entities.map((entity, index) => {
      const raw = rawRows[index];
      const board = entity as BoardEntityWithAuditNames;

      if (entity.createdBy && raw?.createdByName) {
        board.createdByName = raw.createdByName;
      }
      if (entity.updatedBy && raw?.updatedByName) {
        board.updatedByName = raw.updatedByName;
      }
      if (entity.deletedBy && raw?.deletedByName) {
        board.deletedByName = raw.deletedByName;
      }

      return board;
    });
  }

  private async attachAssignees(
    boards: BoardEntityWithAuditNames[],
  ): Promise<void> {
    const boardIds = boards.map((board) => board.id);

    if (boardIds.length === 0) {
      return;
    }

    const rows = (await this.assigneeRepository
      .createQueryBuilder('assignees')
      .innerJoin('users', 'users', 'users.id = assignees.user_id')
      .leftJoin(
        'users',
        'assignedByUser',
        'assignedByUser.id = assignees.assigned_by',
      )
      .where('assignees.board_id IN (:...boardIds)', { boardIds })
      .andWhere('users.deleted_at IS NULL')
      .select('assignees.board_id', 'boardId')
      .addSelect('assignees.user_id', 'userId')
      .addSelect('users.username', 'userName')
      .addSelect('users.work_email', 'workEmail')
      .addSelect('users.employee_code', 'employeeCode')
      .addSelect('assignees.has_secure_access', 'hasSecureAccess')
      .addSelect('assignees.assigned_at', 'assignedAt')
      .addSelect('assignees.assigned_by', 'assignedBy')
      .addSelect(
        "NULLIF(BTRIM(CONCAT(assignedByUser.first_name, ' ', assignedByUser.last_name)), '')",
        'assignedByName',
      )
      .orderBy('assignees.assigned_at', 'DESC')
      .addOrderBy('assignees.user_id', 'ASC')
      .getRawMany()) as BoardAssigneeForBoardsRaw[];

    const assigneesByBoardId = rows.reduce((acc, row) => {
      const assignees = acc.get(row.boardId) ?? [];
      assignees.push({
        boardId: row.boardId,
        userId: row.userId,
        userName: row.userName,
        workEmail: row.workEmail,
        employeeCode: row.employeeCode ?? undefined,
        hasSecureAccess: row.hasSecureAccess,
        assignedAt: row.assignedAt,
        assignedBy: row.assignedBy,
        assignedByName: row.assignedByName ?? undefined,
      });
      acc.set(row.boardId, assignees);

      return acc;
    }, new Map<string, BoardAssigneeListItem[]>());

    boards.forEach((board) => {
      const assignees = assigneesByBoardId.get(board.id) ?? [];

      board.assignees = assignees;
      board.boardtotalassigneecount = assignees.length;
      board.boardsecureassigneetotalcount = assignees.filter(
        (assignee) => assignee.hasSecureAccess,
      ).length;
    });
  }

  private async getListSummary(): Promise<BoardListSummary> {
    const raw = (await this.repository
      .createQueryBuilder('boards')
      .select(
        'COUNT(*) FILTER (WHERE boards.is_enabled = TRUE)',
        'boardenabledcount',
      )
      .addSelect(
        'COALESCE(SUM(boards.assigned_candidate_count), 0)',
        'boardassignedcandiates',
      )
      .getRawOne()) as BoardListSummaryRaw | undefined;

    return {
      boardenabledcount: Number(raw?.boardenabledcount ?? 0),
      boardassignedcandiates: Number(raw?.boardassignedcandiates ?? 0),
    };
  }
}
