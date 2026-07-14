import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, QueryDeepPartialEntity, Repository } from 'typeorm';
import { LeavePolicyEntity } from '../../../leave-policy/infrastructure/entities/leave-policy.entity';
import { LeaveTypeEntity } from '../../../leave-type/infrastructure/entities/leave-type.entity';
import { UserEntity } from '../../../user/infrastructure/entities/user.entity';
import { LeaveApplicationEntity } from '../entities/leave-application.entity';

const SORT_COLUMN_MAP: Record<string, string> = {
  createdAt: 'leaveApplication.createdAt',
  updatedAt: 'leaveApplication.updatedAt',
  fromDate: 'leaveApplication.fromDate',
  toDate: 'leaveApplication.toDate',
  numberOfDays: 'leaveApplication.numberOfDays',
  status: 'leaveApplication.status',
  employeeName: 'user.firstName',
};

export type ListLeaveApplicationsOptions = {
  page: number;
  limit: number;
  search?: string;
  employeeId?: string;
  departmentId?: string;
  leaveTypeId?: string;
  leavePolicyId?: string;
  status?: 'pending' | 'approved' | 'rejected' | 'cancelled';
  isHalfDay?: boolean;
  leaveFrom?: string;
  leaveTo?: string;
  appliedFrom?: string;
  appliedTo?: string;
  reviewedBy?: string;
  sortBy?:
    | 'createdAt'
    | 'updatedAt'
    | 'fromDate'
    | 'toDate'
    | 'numberOfDays'
    | 'status'
    | 'employeeName';
  sortOrder?: 'asc' | 'desc';
  accessibleUserIds?: string[] | 'all';
};

@Injectable()
export class LeaveApplicationRepository {
  constructor(
    @InjectRepository(LeaveApplicationEntity)
    private readonly repository: Repository<LeaveApplicationEntity>,
  ) {}

  private applyFilters(
    queryBuilder: ReturnType<
      Repository<LeaveApplicationEntity>['createQueryBuilder']
    >,
    options: ListLeaveApplicationsOptions,
  ): void {
    if (options.search) {
      queryBuilder.andWhere('user.work_email ILIKE :search', {
        search: `%${options.search}%`,
      });
    }

    if (options.employeeId) {
      queryBuilder.andWhere('leaveApplication.user_id = :employeeId', {
        employeeId: options.employeeId,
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
      queryBuilder.andWhere('leaveApplication.leave_policy_id = :leavePolicyId', {
        leavePolicyId: options.leavePolicyId,
      });
    }

    if (options.status) {
      queryBuilder.andWhere('leaveApplication.status = :status', {
        status: options.status,
      });
    }

    if (options.isHalfDay !== undefined) {
      queryBuilder.andWhere('leaveApplication.is_half_day = :isHalfDay', {
        isHalfDay: options.isHalfDay,
      });
    }

    if (options.leaveFrom) {
      queryBuilder.andWhere('leaveApplication.from_date >= :leaveFrom', {
        leaveFrom: options.leaveFrom,
      });
    }

    if (options.leaveTo) {
      queryBuilder.andWhere('leaveApplication.to_date <= :leaveTo', {
        leaveTo: options.leaveTo,
      });
    }

    if (options.appliedFrom) {
      queryBuilder.andWhere('leaveApplication.created_at >= :appliedFrom', {
        appliedFrom: options.appliedFrom,
      });
    }

    if (options.appliedTo) {
      queryBuilder.andWhere('leaveApplication.created_at <= :appliedTo', {
        appliedTo: options.appliedTo,
      });
    }

    if (options.reviewedBy) {
      queryBuilder.andWhere('leaveApplication.reviewed_by = :reviewedBy', {
        reviewedBy: options.reviewedBy,
      });
    }
  }

  private applyAccessScope(
    queryBuilder: ReturnType<
      Repository<LeaveApplicationEntity>['createQueryBuilder']
    >,
    accessibleUserIds: string[] | 'all' | undefined,
  ): void {
    if (!accessibleUserIds || accessibleUserIds === 'all') {
      return;
    }

    if (accessibleUserIds.length === 0) {
      queryBuilder.andWhere('1 = 0');
      return;
    }

    queryBuilder.andWhere('leaveApplication.user_id IN (:...accessibleUserIds)', {
      accessibleUserIds,
    });
  }

  async findOneByIdForUpdate(
    id: string,
    manager: EntityManager,
  ): Promise<LeaveApplicationEntity | null> {
    return manager
      .getRepository(LeaveApplicationEntity)
      .createQueryBuilder('leaveApplication')
      .setLock('pessimistic_write')
      .where('leaveApplication.id = :id', { id })
      .andWhere('leaveApplication.deleted_at IS NULL')
      .getOne();
  }

  async update(
    id: string,
    data: QueryDeepPartialEntity<LeaveApplicationEntity>,
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager
      ? manager.getRepository(LeaveApplicationEntity)
      : this.repository;

    await repo.update(id, {
      ...data,
      updatedAt: new Date(),
    });
  }

  async create(entity: LeaveApplicationEntity): Promise<LeaveApplicationEntity> {
    return this.repository.save(entity);
  }

  async findOneByIdWithRelations(
    id: string,
  ): Promise<LeaveApplicationEntity | null> {
    return this.repository
      .createQueryBuilder('leaveApplication')
      .innerJoinAndMapOne(
        'leaveApplication.user',
        UserEntity,
        'user',
        'user.id = leaveApplication.user_id AND user.deleted_at IS NULL',
      )
      .innerJoinAndMapOne(
        'leaveApplication.leavePolicy',
        LeavePolicyEntity,
        'leavePolicy',
        'leavePolicy.id = leaveApplication.leave_policy_id AND leavePolicy.deleted_at IS NULL',
      )
      .innerJoinAndMapOne(
        'leaveApplication.leaveType',
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leave_type_id AND leaveType.deleted_at IS NULL',
      )
      .leftJoinAndMapOne(
        'leaveApplication.reviewer',
        UserEntity,
        'reviewer',
        'reviewer.id = leaveApplication.reviewed_by AND reviewer.deleted_at IS NULL',
      )
      .where('leaveApplication.id = :id', { id })
      .andWhere('leaveApplication.deleted_at IS NULL')
      .getOne();
  }

  async findAllPaginated(
    options: ListLeaveApplicationsOptions,
  ): Promise<{ items: LeaveApplicationEntity[]; total: number }> {
    const sortBy = options.sortBy ?? 'createdAt';
    const sortOrder = (options.sortOrder ?? 'desc').toUpperCase() as
      | 'ASC'
      | 'DESC';
    const sortColumn = SORT_COLUMN_MAP[sortBy] ?? SORT_COLUMN_MAP.createdAt;

    const queryBuilder = this.repository
      .createQueryBuilder('leaveApplication')
      .innerJoinAndMapOne(
        'leaveApplication.user',
        UserEntity,
        'user',
        'user.id = leaveApplication.user_id AND user.deleted_at IS NULL',
      )
      .innerJoinAndMapOne(
        'leaveApplication.leavePolicy',
        LeavePolicyEntity,
        'leavePolicy',
        'leavePolicy.id = leaveApplication.leave_policy_id AND leavePolicy.deleted_at IS NULL',
      )
      .innerJoinAndMapOne(
        'leaveApplication.leaveType',
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leave_type_id AND leaveType.deleted_at IS NULL',
      )
      .leftJoinAndMapOne(
        'leaveApplication.reviewer',
        UserEntity,
        'reviewer',
        'reviewer.id = leaveApplication.reviewed_by AND reviewer.deleted_at IS NULL',
      )
      .where('leaveApplication.deleted_at IS NULL');

    this.applyFilters(queryBuilder, options);
    this.applyAccessScope(queryBuilder, options.accessibleUserIds);

    queryBuilder
      .orderBy(sortColumn, sortOrder)
      .addOrderBy('leaveApplication.id', 'ASC')
      .skip((options.page - 1) * options.limit)
      .take(options.limit);

    const countQuery = this.repository
      .createQueryBuilder('leaveApplication')
      .innerJoin(
        UserEntity,
        'user',
        'user.id = leaveApplication.user_id AND user.deleted_at IS NULL',
      )
      .innerJoin(
        LeavePolicyEntity,
        'leavePolicy',
        'leavePolicy.id = leaveApplication.leave_policy_id AND leavePolicy.deleted_at IS NULL',
      )
      .innerJoin(
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leave_type_id AND leaveType.deleted_at IS NULL',
      )
      .where('leaveApplication.deleted_at IS NULL');

    this.applyFilters(countQuery, options);
    this.applyAccessScope(countQuery, options.accessibleUserIds);

    const [items, total] = await Promise.all([
      queryBuilder.getMany(),
      countQuery.getCount(),
    ]);

    return { items, total };
  }

  async countByStatus(
    options: Omit<ListLeaveApplicationsOptions, 'page' | 'limit' | 'status' | 'sortBy' | 'sortOrder'>,
  ): Promise<Record<'pending' | 'approved' | 'rejected' | 'cancelled', number>> {
    const queryBuilder = this.repository
      .createQueryBuilder('leaveApplication')
      .select('leaveApplication.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .innerJoin(
        UserEntity,
        'user',
        'user.id = leaveApplication.user_id AND user.deleted_at IS NULL',
      )
      .innerJoin(
        LeavePolicyEntity,
        'leavePolicy',
        'leavePolicy.id = leaveApplication.leave_policy_id AND leavePolicy.deleted_at IS NULL',
      )
      .innerJoin(
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leave_type_id AND leaveType.deleted_at IS NULL',
      )
      .where('leaveApplication.deleted_at IS NULL')
      .groupBy('leaveApplication.status');

    this.applyFilters(queryBuilder, {
      ...options,
      page: 1,
      limit: 1,
    });
    this.applyAccessScope(queryBuilder, options.accessibleUserIds);

    const rows = await queryBuilder.getRawMany<{ status: string; count: string }>();

    const counts: Record<'pending' | 'approved' | 'rejected' | 'cancelled', number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      cancelled: 0,
    };

    for (const row of rows) {
      if (row.status in counts) {
        counts[row.status as keyof typeof counts] = Number(row.count) || 0;
      }
    }

    return counts;
  }

  async hasOverlappingApplication(input: {
    userId: string;
    fromDate: string;
    toDate: string;
    excludeId?: string;
  }): Promise<boolean> {
    const queryBuilder = this.repository
      .createQueryBuilder('leaveApplication')
      .where('leaveApplication.user_id = :userId', {
        userId: input.userId,
      })
      .andWhere('leaveApplication.deleted_at IS NULL')
      .andWhere("leaveApplication.status NOT IN ('cancelled', 'rejected')")
      .andWhere('leaveApplication.from_date <= :toDate', { toDate: input.toDate })
      .andWhere('leaveApplication.to_date >= :fromDate', {
        fromDate: input.fromDate,
      });

    if (input.excludeId) {
      queryBuilder.andWhere('leaveApplication.id != :excludeId', {
        excludeId: input.excludeId,
      });
    }

    const count = await queryBuilder.getCount();

    return count > 0;
  }
}
