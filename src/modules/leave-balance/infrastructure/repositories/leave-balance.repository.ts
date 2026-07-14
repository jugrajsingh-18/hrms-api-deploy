import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { EmployeeBalanceSummaryDomain } from '../../domain/leave-balance.domain';
import { LeaveBalanceEntity } from '../entities/leave-balance.entity';
import { LeavePolicyEntity } from '../../../leave-policy/infrastructure/entities/leave-policy.entity';
import { LeaveTypeEntity } from '../../../leave-type/infrastructure/entities/leave-type.entity';
import { UserEntity } from '../../../user/infrastructure/entities/user.entity';

const FLAT_SORT_COLUMN_MAP: Record<string, string> = {
  allocatedDays: 'leaveBalance.allocated_days',
  carryForwardDays: 'leaveBalance.carry_forward_days',
  usedDays: 'leaveBalance.used_days',
  remainingDays: 'leaveBalance.remaining_days',
  year: 'leaveBalance.year',
  createdAt: 'leaveBalance.created_at',
  updatedAt: 'leaveBalance.updated_at',
};

const EMPLOYEE_SORT_COLUMN_MAP: Record<string, string> = {
  totalRemainingDays: 'total_remaining_days',
  fullName: 'full_name',
  year: 'summary_year',
};

export type LeaveBalanceListOptions = {
  page: number;
  limit: number;
  search?: string;
  userId?: string;
  departmentId?: string;
  leaveTypeId?: string;
  leavePolicyId?: string;
  year?: number;
  hasRemainingBalance?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  accessibleUserIds?: string[] | 'all';
};

@Injectable()
export class LeaveBalanceRepository {
  constructor(
    @InjectRepository(LeaveBalanceEntity)
    private readonly repository: Repository<LeaveBalanceEntity>,
  ) {}

  private applyAccessScope(
    queryBuilder: ReturnType<Repository<LeaveBalanceEntity>['createQueryBuilder']>,
    accessibleUserIds: string[] | 'all' | undefined,
    userAlias = 'user',
  ): void {
    if (!accessibleUserIds || accessibleUserIds === 'all') {
      return;
    }

    if (accessibleUserIds.length === 0) {
      queryBuilder.andWhere('1 = 0');
      return;
    }

    queryBuilder.andWhere(`${userAlias}.id IN (:...accessibleUserIds)`, {
      accessibleUserIds,
    });
  }

  private applyCommonFilters(
    queryBuilder: ReturnType<Repository<LeaveBalanceEntity>['createQueryBuilder']>,
    options: LeaveBalanceListOptions,
  ): void {
    if (options.search) {
      queryBuilder.andWhere(
        `(
          user.first_name ILIKE :search OR
          user.last_name ILIKE :search OR
          user.work_email ILIKE :search OR
          user.employee_code ILIKE :search OR
          leavePolicy.name ILIKE :search OR
          leaveType.name ILIKE :search OR
          leaveType.code ILIKE :search
        )`,
        { search: `%${options.search}%` },
      );
    }

    if (options.userId) {
      queryBuilder.andWhere('leaveBalance.user_id = :userId', {
        userId: options.userId,
      });
    }

    if (options.departmentId) {
      queryBuilder.andWhere('user.department_id = :departmentId', {
        departmentId: options.departmentId,
      });
    }

    if (options.leaveTypeId) {
      queryBuilder.andWhere('leavePolicy.leave_type_id = :leaveTypeId', {
        leaveTypeId: options.leaveTypeId,
      });
    }

    if (options.leavePolicyId) {
      queryBuilder.andWhere('leaveBalance.leave_policy_id = :leavePolicyId', {
        leavePolicyId: options.leavePolicyId,
      });
    }

    if (options.year !== undefined) {
      queryBuilder.andWhere('leaveBalance.year = :year', { year: options.year });
    }

    if (options.hasRemainingBalance === true) {
      queryBuilder.andWhere('leaveBalance.remaining_days > 0');
    } else if (options.hasRemainingBalance === false) {
      queryBuilder.andWhere('leaveBalance.remaining_days <= 0');
    }
  }

  private joinRelations(
    queryBuilder: ReturnType<Repository<LeaveBalanceEntity>['createQueryBuilder']>,
  ): void {
    queryBuilder
      .innerJoin(
        UserEntity,
        'user',
        'user.id = leaveBalance.user_id AND user.deleted_at IS NULL',
      )
      .innerJoin(
        LeavePolicyEntity,
        'leavePolicy',
        'leavePolicy.id = leaveBalance.leave_policy_id AND leavePolicy.deleted_at IS NULL',
      )
      .innerJoin(
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leave_type_id AND leaveType.deleted_at IS NULL',
      );
  }

  async findAllPaginated(
    options: LeaveBalanceListOptions,
  ): Promise<{ items: LeaveBalanceEntity[]; total: number }> {
    const sortBy = options.sortBy ?? 'createdAt';
    const sortOrder = (options.sortOrder ?? 'desc').toUpperCase() as
      | 'ASC'
      | 'DESC';
    const sortColumn =
      FLAT_SORT_COLUMN_MAP[sortBy] ?? FLAT_SORT_COLUMN_MAP.createdAt;

    const queryBuilder = this.repository.createQueryBuilder('leaveBalance');

    this.joinRelations(queryBuilder);
    this.applyCommonFilters(queryBuilder, options);
    this.applyAccessScope(queryBuilder, options.accessibleUserIds);

    queryBuilder
      .orderBy(sortColumn, sortOrder)
      .addOrderBy('leaveBalance.id', 'ASC')
      .skip((options.page - 1) * options.limit)
      .take(options.limit);

    const countQueryBuilder = this.repository
      .createQueryBuilder('leaveBalance');

    this.joinRelations(countQueryBuilder);
    this.applyCommonFilters(countQueryBuilder, options);
    this.applyAccessScope(countQueryBuilder, options.accessibleUserIds);

    const [items, total] = await Promise.all([
      queryBuilder.getMany(),
      countQueryBuilder.getCount(),
    ]);

    return { items, total };
  }

  async findEmployeeSummariesPaginated(
    options: LeaveBalanceListOptions,
  ): Promise<{ items: EmployeeBalanceSummaryDomain[]; total: number }> {
    const sortBy = options.sortBy ?? 'fullName';
    const sortOrder = (options.sortOrder ?? 'asc').toUpperCase() as
      | 'ASC'
      | 'DESC';
    const sortColumn =
      EMPLOYEE_SORT_COLUMN_MAP[sortBy] ?? EMPLOYEE_SORT_COLUMN_MAP.fullName;

    const params: unknown[] = [];
    let paramIndex = 1;
    const whereClauses = [
      'u.deleted_at IS NULL',
      'lp.deleted_at IS NULL',
      'lt.deleted_at IS NULL',
    ];

    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${paramIndex++}`;
    };

    if (options.search) {
      const searchParam = addParam(`%${options.search}%`);
      whereClauses.push(`(
        u.first_name ILIKE ${searchParam} OR
        u.last_name ILIKE ${searchParam} OR
        u.work_email ILIKE ${searchParam} OR
        u.employee_code ILIKE ${searchParam} OR
        lp.name ILIKE ${searchParam} OR
        lt.name ILIKE ${searchParam} OR
        lt.code ILIKE ${searchParam}
      )`);
    }

    if (options.userId) {
      whereClauses.push(`lb.user_id = ${addParam(options.userId)}`);
    }

    if (options.departmentId) {
      whereClauses.push(`u.department_id = ${addParam(options.departmentId)}`);
    }

    if (options.leaveTypeId) {
      whereClauses.push(`lp.leave_type_id = ${addParam(options.leaveTypeId)}`);
    }

    if (options.leavePolicyId) {
      whereClauses.push(
        `lb.leave_policy_id = ${addParam(options.leavePolicyId)}`,
      );
    }

    if (options.year !== undefined) {
      whereClauses.push(`lb.year = ${addParam(options.year)}`);
    }

    if (options.hasRemainingBalance === true) {
      whereClauses.push('lb.remaining_days > 0');
    } else if (options.hasRemainingBalance === false) {
      whereClauses.push('lb.remaining_days <= 0');
    }

    if (
      options.accessibleUserIds &&
      options.accessibleUserIds !== 'all'
    ) {
      if (options.accessibleUserIds.length === 0) {
        return { items: [], total: 0 };
      }

      const idsParam = addParam(options.accessibleUserIds);
      whereClauses.push(`lb.user_id = ANY(${idsParam}::uuid[])`);
    }

    const whereSql = whereClauses.join(' AND ');

    const countParams = [...params];
    const countSql = `
      SELECT COUNT(*)::int AS total
      FROM (
        SELECT lb.user_id, lb.year
        FROM leave_balances lb
        INNER JOIN users u ON u.id = lb.user_id
        INNER JOIN leave_policies lp ON lp.id = lb.leave_policy_id
        INNER JOIN leave_types lt ON lt.id = lp.leave_type_id
        WHERE ${whereSql}
        GROUP BY lb.user_id, lb.year
      ) grouped
    `;

    const dataParams = [...params, options.limit, (options.page - 1) * options.limit];
    const limitParam = `$${paramIndex++}`;
    const offsetParam = `$${paramIndex++}`;

    const dataSql = `
      SELECT
        lb.user_id AS user_id,
        TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS full_name,
        u.employee_code AS employee_code,
        u.department_id AS department_id,
        lb.year AS summary_year,
        SUM(lb.remaining_days)::numeric AS total_remaining_days,
        COUNT(DISTINCT lp.leave_type_id)::int AS leave_type_count
      FROM leave_balances lb
      INNER JOIN users u ON u.id = lb.user_id
      INNER JOIN leave_policies lp ON lp.id = lb.leave_policy_id
      INNER JOIN leave_types lt ON lt.id = lp.leave_type_id
      WHERE ${whereSql}
      GROUP BY lb.user_id, u.first_name, u.last_name, u.employee_code, u.department_id, lb.year
      ORDER BY ${sortColumn} ${sortOrder}, full_name ASC
      LIMIT ${limitParam} OFFSET ${offsetParam}
    `;

    const [countRows, dataRows] = await Promise.all([
      this.repository.manager.query<Array<{ total: number }>>(countSql, countParams),
      this.repository.manager.query<
        Array<{
          user_id: string;
          full_name: string;
          employee_code?: string;
          department_id?: string;
          summary_year: number;
          total_remaining_days: string;
          leave_type_count: number;
        }>
      >(dataSql, dataParams),
    ]);

    const items = dataRows.map(
      (row) =>
        new EmployeeBalanceSummaryDomain({
          userId: row.user_id,
          fullName: row.full_name,
          employeeCode: row.employee_code ?? undefined,
          departmentId: row.department_id ?? undefined,
          year: Number(row.summary_year),
          totalRemainingDays: Number(row.total_remaining_days),
          leaveTypeCount: Number(row.leave_type_count),
        }),
    );

    return { items, total: countRows[0]?.total ?? 0 };
  }

  async findByIdWithRelations(
    id: string,
    manager?: EntityManager,
  ): Promise<LeaveBalanceEntity | null> {
    const repo = manager
      ? manager.getRepository(LeaveBalanceEntity)
      : this.repository;

    return repo
      .createQueryBuilder('leaveBalance')
      .innerJoinAndMapOne(
        'leaveBalance.user',
        UserEntity,
        'user',
        'user.id = leaveBalance.user_id AND user.deleted_at IS NULL',
      )
      .innerJoinAndMapOne(
        'leaveBalance.leavePolicy',
        LeavePolicyEntity,
        'leavePolicy',
        'leavePolicy.id = leaveBalance.leave_policy_id AND leavePolicy.deleted_at IS NULL',
      )
      .innerJoinAndMapOne(
        'leaveBalance.leaveType',
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leave_type_id AND leaveType.deleted_at IS NULL',
      )
      .where('leaveBalance.id = :id', { id })
      .getOne();
  }

  async findByIdForUpdate(
    id: string,
    manager: EntityManager,
  ): Promise<LeaveBalanceEntity | null> {
    return manager
      .getRepository(LeaveBalanceEntity)
      .createQueryBuilder('leaveBalance')
      .setLock('pessimistic_write')
      .where('leaveBalance.id = :id', { id })
      .getOne();
  }

  async findByUserIdWithRelations(
    userId: string,
    year?: number,
  ): Promise<LeaveBalanceEntity[]> {
    const queryBuilder = this.repository
      .createQueryBuilder('leaveBalance')
      .innerJoinAndMapOne(
        'leaveBalance.user',
        UserEntity,
        'user',
        'user.id = leaveBalance.user_id AND user.deleted_at IS NULL',
      )
      .innerJoinAndMapOne(
        'leaveBalance.leavePolicy',
        LeavePolicyEntity,
        'leavePolicy',
        'leavePolicy.id = leaveBalance.leave_policy_id AND leavePolicy.deleted_at IS NULL',
      )
      .innerJoinAndMapOne(
        'leaveBalance.leaveType',
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leave_type_id AND leaveType.deleted_at IS NULL',
      )
      .where('leaveBalance.user_id = :userId', { userId })
      .orderBy('leaveType.name', 'ASC')
      .addOrderBy('leaveBalance.id', 'ASC');

    if (year !== undefined) {
      queryBuilder.andWhere('leaveBalance.year = :year', { year });
    }

    return queryBuilder.getMany();
  }

  async findByUserPolicyYear(
    userId: string,
    leavePolicyId: string,
    year: number,
    manager?: EntityManager,
  ): Promise<LeaveBalanceEntity | null> {
    const repo = manager
      ? manager.getRepository(LeaveBalanceEntity)
      : this.repository;

    return repo.findOne({
      where: { userId, leavePolicyId, year },
    });
  }

  async existsByUserPolicyYear(
    userId: string,
    leavePolicyId: string,
    year: number,
  ): Promise<boolean> {
    const count = await this.repository.count({
      where: { userId, leavePolicyId, year },
    });
    return count > 0;
  }

  async create(
    entity: LeaveBalanceEntity,
    manager?: EntityManager,
  ): Promise<LeaveBalanceEntity> {
    const repo = manager
      ? manager.getRepository(LeaveBalanceEntity)
      : this.repository;

    return repo.save(entity);
  }

  async findAllByPolicyIdAndYearWithUser(
    leavePolicyId: string,
    year: number,
  ): Promise<LeaveBalanceEntity[]> {
    return this.repository
      .createQueryBuilder('leaveBalance')
      .innerJoinAndMapOne(
        'leaveBalance.user',
        UserEntity,
        'user',
        'user.id = leaveBalance.user_id AND user.deleted_at IS NULL',
      )
      .where('leaveBalance.leave_policy_id = :leavePolicyId', { leavePolicyId })
      .andWhere('leaveBalance.year = :year', { year })
      .orderBy('user.first_name', 'ASC')
      .addOrderBy('user.last_name', 'ASC')
      .addOrderBy('leaveBalance.id', 'ASC')
      .getMany();
  }

  async countByPolicyIdAndYear(
    leavePolicyId: string,
    year: number,
  ): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('leaveBalance')
      .innerJoin(
        UserEntity,
        'user',
        'user.id = leaveBalance.user_id AND user.deleted_at IS NULL',
      )
      .where('leaveBalance.leave_policy_id = :leavePolicyId', { leavePolicyId })
      .andWhere('leaveBalance.year = :year', { year })
      .getCount();

    return result;
  }

  async findByPolicyIdAndYearWithUserBatch(
    leavePolicyId: string,
    year: number,
    offset: number,
    limit: number,
  ): Promise<LeaveBalanceEntity[]> {
    return this.repository
      .createQueryBuilder('leaveBalance')
      .innerJoinAndMapOne(
        'leaveBalance.user',
        UserEntity,
        'user',
        'user.id = leaveBalance.user_id AND user.deleted_at IS NULL',
      )
      .where('leaveBalance.leave_policy_id = :leavePolicyId', { leavePolicyId })
      .andWhere('leaveBalance.year = :year', { year })
      .orderBy('leaveBalance.id', 'ASC')
      .skip(offset)
      .take(limit)
      .getMany();
  }

  async countDistinctUsersByPolicyId(leavePolicyId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('leaveBalance')
      .select('COUNT(DISTINCT leaveBalance.user_id)', 'count')
      .where('leaveBalance.leave_policy_id = :leavePolicyId', { leavePolicyId })
      .getRawOne<{ count: string }>();

    return Number(result?.count ?? 0);
  }

  async updateAdjustment(
    id: string,
    data: {
      allocatedDays: number;
      carryForwardDays: number;
      usedDays: number;
      updatedBy?: string;
    },
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager
      ? manager.getRepository(LeaveBalanceEntity)
      : this.repository;

    await repo.update(id, {
      allocatedDays: data.allocatedDays,
      carryForwardDays: data.carryForwardDays,
      usedDays: data.usedDays,
      updatedBy: data.updatedBy,
      updatedAt: new Date(),
    });
  }

  async updateAllocation(
    id: string,
    data: {
      allocatedDays: number;
      carryForwardDays: number;
      updatedBy?: string;
    },
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager
      ? manager.getRepository(LeaveBalanceEntity)
      : this.repository;

    await repo.update(id, {
      allocatedDays: data.allocatedDays,
      carryForwardDays: data.carryForwardDays,
      updatedBy: data.updatedBy,
      updatedAt: new Date(),
    });
  }
}
