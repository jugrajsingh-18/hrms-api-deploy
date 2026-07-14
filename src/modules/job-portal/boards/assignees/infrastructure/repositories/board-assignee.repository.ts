import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  BoardAssigneeQueryDto,
  BoardAssigneeSortBy,
} from '../../dto/board-assignee-query.dto';
import { BoardAssigneeEntity } from '../entities/board-assignee.entity';

export type BoardAssigneeListItem = {
  boardId: string;
  userId: string;
  userName: string;
  workEmail: string;
  employeeCode?: string;
  hasSecureAccess: boolean;
  assignedAt: Date;
  assignedBy: string;
  assignedByName?: string;
};

type BoardAssigneeListRaw = {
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

type BoardAssigneeSummaryRaw = {
  boardtotalassigneecount?: string | number | null;
  boardsecureassigneetotalcount?: string | number | null;
};

export type BoardAssigneeSummary = {
  boardtotalassigneecount: number;
  boardsecureassigneetotalcount: number;
};

const BOARD_ASSIGNEE_SORT_COLUMNS: Record<BoardAssigneeSortBy, string> = {
  [BoardAssigneeSortBy.USER_NAME]:
    "NULLIF(BTRIM(CONCAT(users.first_name, ' ', users.last_name)), '')",
  [BoardAssigneeSortBy.ASSIGNED_AT]: 'assignees.assigned_at',
  [BoardAssigneeSortBy.HAS_SECURE_ACCESS]: 'assignees.has_secure_access',
};

@Injectable()
export class BoardAssigneeRepository {
  constructor(
    @InjectRepository(BoardAssigneeEntity)
    private readonly repository: Repository<BoardAssigneeEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findExistingUserIds(
    boardId: string,
    userIds: string[],
  ): Promise<Set<string>> {
    if (userIds.length === 0) {
      return new Set();
    }

    const existing = await this.repository.find({
      select: { userId: true },
      where: { boardId, userId: In(userIds) },
    });

    return new Set(existing.map((assignee) => assignee.userId));
  }

  async findAllByBoardId(
    boardId: string,
    query: BoardAssigneeQueryDto,
  ): Promise<{
    items: BoardAssigneeListItem[];
    total: number;
    summary: BoardAssigneeSummary;
  }> {
    const queryBuilder = this.repository
      .createQueryBuilder('assignees')
      .innerJoin('users', 'users', 'users.id = assignees.user_id')
      .leftJoin(
        'users',
        'assignedByUser',
        'assignedByUser.id = assignees.assigned_by',
      )
      .where('assignees.board_id = :boardId', { boardId })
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
      );
    const search = query.search?.trim();

    if (search) {
      queryBuilder.andWhere(
        `(${[
          'users.username ILIKE :search',
          'users.work_email ILIKE :search',
          'users.employee_code ILIKE :search',
        ].join(' OR ')})`,
        { search: `%${search}%` },
      );
    }
    if (query.hasSecureAccess !== undefined) {
      queryBuilder.andWhere(
        'assignees.has_secure_access = :hasSecureAccess',
        { hasSecureAccess: query.hasSecureAccess },
      );
    }

    const total = await queryBuilder.clone().getCount();
    const summary = await this.getBoardAssigneeSummary(boardId);
    const rows = (await queryBuilder
      .orderBy(
        BOARD_ASSIGNEE_SORT_COLUMNS[query.sortBy],
        query.sortOrder,
      )
      .addOrderBy('assignees.user_id', 'ASC')
      .limit(query.limit)
      .offset((query.page - 1) * query.limit)
      .getRawMany()) as BoardAssigneeListRaw[];

    return {
      items: rows.map((row) => ({
        boardId: row.boardId,
        userId: row.userId,
        userName: row.userName,
        workEmail: row.workEmail,
        employeeCode: row.employeeCode ?? undefined,
        hasSecureAccess: row.hasSecureAccess,
        assignedAt: row.assignedAt,
        assignedBy: row.assignedBy,
        assignedByName: row.assignedByName ?? undefined,
      })),
      total,
      summary,
    };
  }

  async findByBoardAndUser(
    boardId: string,
    userId: string,
  ): Promise<BoardAssigneeEntity | null> {
    return this.repository.findOne({ where: { boardId, userId } });
  }

  async updateSecureAccess(
    boardId: string,
    userId: string,
    hasSecureAccess: boolean,
  ): Promise<BoardAssigneeEntity | null> {
    await this.repository.update({ boardId, userId }, { hasSecureAccess });
    return this.findByBoardAndUser(boardId, userId);
  }

  async countSecureAccessAssignees(boardId: string): Promise<number> {
    return this.repository.count({
      where: { boardId, hasSecureAccess: true },
    });
  }

  async deleteByBoardAndUser(boardId: string, userId: string): Promise<void> {
    await this.repository.delete({ boardId, userId });
  }

  async insertManyTransactionally(
    entities: BoardAssigneeEntity[],
  ): Promise<BoardAssigneeEntity[]> {
    if (entities.length === 0) {
      return [];
    }

    return this.dataSource.transaction((manager) =>
      manager.getRepository(BoardAssigneeEntity).save(entities),
    );
  }

  private async getBoardAssigneeSummary(
    boardId: string,
  ): Promise<BoardAssigneeSummary> {
    const raw = (await this.repository
      .createQueryBuilder('assignees')
      .innerJoin('users', 'users', 'users.id = assignees.user_id')
      .where('assignees.board_id = :boardId', { boardId })
      .andWhere('users.deleted_at IS NULL')
      .select('COUNT(*)', 'boardtotalassigneecount')
      .addSelect(
        'COUNT(*) FILTER (WHERE assignees.has_secure_access = TRUE)',
        'boardsecureassigneetotalcount',
      )
      .getRawOne()) as BoardAssigneeSummaryRaw | undefined;

    return {
      boardtotalassigneecount: Number(raw?.boardtotalassigneecount ?? 0),
      boardsecureassigneetotalcount: Number(
        raw?.boardsecureassigneetotalcount ?? 0,
      ),
    };
  }
}
