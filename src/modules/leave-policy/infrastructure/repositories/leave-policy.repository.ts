import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { LeavePolicyRuleSlabDto } from '../../dto/leave-policy-rules.dto';
import { LeaveTypeEntity } from '../../../leave-type/infrastructure/entities/leave-type.entity';
import { LeavePolicyEntity } from '../entities/leave-policy.entity';

const SORT_COLUMN_MAP: Record<string, string> = {
  name: 'leavePolicy.name',
  effectiveFrom: 'leavePolicy.effectiveFrom',
  effectiveTo: 'leavePolicy.effectiveTo',
  minNoticeDays: 'leavePolicy.minNoticeDays',
  createdAt: 'leavePolicy.createdAt',
  updatedAt: 'leavePolicy.updatedAt',
};

@Injectable()
export class LeavePolicyRepository {
  constructor(
    @InjectRepository(LeavePolicyEntity)
    private readonly repository: Repository<LeavePolicyEntity>,
  ) {}

  async create(entity: LeavePolicyEntity): Promise<LeavePolicyEntity> {
    return this.repository.save(entity);
  }

  async createReplacingActive(
    entity: LeavePolicyEntity,
    updatedBy?: string,
  ): Promise<LeavePolicyEntity> {
    return this.repository.manager.transaction(async (manager) => {
      if (entity.isActive) {
        await this.deactivateOtherActivePoliciesWithManager(manager, {
          leaveTypeId: entity.leaveTypeId,
          keepPolicyId: entity.id,
          updatedBy,
        });
      }

      return manager.getRepository(LeavePolicyEntity).save(entity);
    });
  }

  async findById(id: string): Promise<LeavePolicyEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async softDelete(policyId: string, deletedBy: string): Promise<void> {
    await this.repository.update(policyId, { deletedBy });
    await this.repository.softDelete(policyId);
  }

  async isPolicyInUse(policyId: string): Promise<boolean> {
    const [hasBalances, hasCarryForwards] = await Promise.all([
      this.hasBalancesForPolicy(policyId),
      this.hasCarryForwardRecordsForPolicy(policyId),
    ]);

    return hasBalances || hasCarryForwards;
  }

  private async tableExists(tableName: string): Promise<boolean> {
    const result = await this.repository.manager.query<
      Array<{ exists: boolean }>
    >(
      `
        SELECT EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_schema = 'public'
            AND table_name = $1
        ) AS exists
      `,
      [tableName],
    );

    return result[0]?.exists ?? false;
  }

  private async hasRowsInTable(
    tableName: string,
    policyId: string,
    policyColumn = 'leave_policy_id',
  ): Promise<boolean> {
    if (!(await this.tableExists(tableName))) {
      return false;
    }

    const result = await this.repository.manager.query<
      Array<{ exists: boolean }>
    >(
      `
        SELECT EXISTS (
          SELECT 1
          FROM ${tableName}
          WHERE ${policyColumn} = $1
        ) AS exists
      `,
      [policyId],
    );

    return result[0]?.exists ?? false;
  }

  private async hasBalancesForPolicy(policyId: string): Promise<boolean> {
    return this.hasRowsInTable('leave_balances', policyId);
  }

  private async hasCarryForwardRecordsForPolicy(
    policyId: string,
  ): Promise<boolean> {
    return this.hasRowsInTable('leave_carry_forwards', policyId);
  }

  async hasActivePoliciesForLeaveType(leaveTypeId: string): Promise<boolean> {
    const activePolicy = await this.repository.findOne({
      where: { leaveTypeId, isActive: true },
    });

    return activePolicy !== null;
  }

  async findActivePolicyByLeaveType(
    leaveTypeId: string,
    excludePolicyId?: string,
  ): Promise<LeavePolicyEntity | null> {
    const queryBuilder = this.repository
      .createQueryBuilder('leavePolicy')
      .where('leavePolicy.leaveTypeId = :leaveTypeId', { leaveTypeId })
      .andWhere('leavePolicy.isActive = true')
      .andWhere('leavePolicy.deletedAt IS NULL');

    if (excludePolicyId) {
      queryBuilder.andWhere('leavePolicy.id != :excludePolicyId', {
        excludePolicyId,
      });
    }

    return queryBuilder.getOne();
  }

  private async deactivateOtherActivePoliciesWithManager(
    manager: EntityManager,
    options: {
      leaveTypeId: string;
      keepPolicyId?: string;
      updatedBy?: string;
    },
  ): Promise<void> {
    const partial: QueryDeepPartialEntity<LeavePolicyEntity> = {
      isActive: false,
      updatedAt: new Date(),
    };

    if (options.updatedBy) {
      partial.updatedBy = options.updatedBy;
    }

    const queryBuilder = manager
      .createQueryBuilder()
      .update(LeavePolicyEntity)
      .set(partial)
      .where('leaveTypeId = :leaveTypeId', { leaveTypeId: options.leaveTypeId })
      .andWhere('isActive = true')
      .andWhere('deletedAt IS NULL');

    if (options.keepPolicyId) {
      queryBuilder.andWhere('id != :keepPolicyId', {
        keepPolicyId: options.keepPolicyId,
      });
    }

    await queryBuilder.execute();
  }

  async updateReplacingActive(options: {
    policyId: string;
    leaveTypeId: string;
    partial: Partial<LeavePolicyEntity>;
    deactivateOthers: boolean;
    updatedBy?: string;
  }): Promise<void> {
    await this.repository.manager.transaction(async (manager) => {
      if (options.deactivateOthers) {
        await this.deactivateOtherActivePoliciesWithManager(manager, {
          leaveTypeId: options.leaveTypeId,
          keepPolicyId: options.policyId,
          updatedBy: options.updatedBy,
        });
      }

      await manager.update(
        LeavePolicyEntity,
        options.policyId,
        options.partial as QueryDeepPartialEntity<LeavePolicyEntity>,
      );
    });
  }

  async isOnlyActivePolicy(options: {
    leaveTypeId: string;
    policyId: string;
  }): Promise<boolean> {
    const result = await this.repository
      .createQueryBuilder('leavePolicy')
      .select('COUNT(leavePolicy.id)', 'count')
      .where('leavePolicy.leaveTypeId = :leaveTypeId', {
        leaveTypeId: options.leaveTypeId,
      })
      .andWhere('leavePolicy.isActive = true')
      .andWhere('leavePolicy.deletedAt IS NULL')
      .getRawOne<{ count: string }>();

    if ((result?.count ?? '0') !== '1') {
      return false;
    }

    const activePolicy = await this.findActivePolicyByLeaveType(
      options.leaveTypeId,
    );
    return activePolicy?.id === options.policyId;
  }

  async update(
    policyId: string,
    partial: Partial<LeavePolicyEntity>,
  ): Promise<void> {
    await this.repository.update(
      policyId,
      partial as QueryDeepPartialEntity<LeavePolicyEntity>,
    );
  }

  async findAllPaginated(options: {
    page: number;
    limit: number;
    search?: string;
    leaveTypeId?: string;
    isActive?: boolean;
    isPaid?: boolean;
    isHalfDayAllowed?: boolean;
    sandwichRule?: boolean;
    requiresDocument?: boolean;
    effectiveFrom?: string;
    effectiveTo?: string;
    sortBy?:
      | 'name'
      | 'effectiveFrom'
      | 'effectiveTo'
      | 'minNoticeDays'
      | 'createdAt'
      | 'updatedAt';
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ items: LeavePolicyEntity[]; total: number }> {
    const sortBy = options.sortBy ?? 'createdAt';
    const sortOrder = (options.sortOrder ?? 'desc').toUpperCase() as
      | 'ASC'
      | 'DESC';
    const sortColumn = SORT_COLUMN_MAP[sortBy] ?? SORT_COLUMN_MAP.createdAt;

    const queryBuilder = this.repository
      .createQueryBuilder('leavePolicy')
      .innerJoinAndMapOne(
        'leavePolicy.leaveType',
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leaveTypeId AND leaveType.deletedAt IS NULL',
      )
      .orderBy(sortColumn, sortOrder)
      .addOrderBy('leavePolicy.id', 'ASC');

    if (options.search) {
      queryBuilder.andWhere(
        '(leavePolicy.name ILIKE :search OR leaveType.name ILIKE :search OR leaveType.code ILIKE :search)',
        { search: `%${options.search}%` },
      );
    }

    if (options.leaveTypeId) {
      queryBuilder.andWhere('leavePolicy.leaveTypeId = :leaveTypeId', {
        leaveTypeId: options.leaveTypeId,
      });
    }

    if (options.isActive !== undefined) {
      queryBuilder.andWhere('leavePolicy.isActive = :isActive', {
        isActive: options.isActive,
      });
    }

    if (options.isPaid !== undefined) {
      queryBuilder.andWhere('leavePolicy.isPaid = :isPaid', {
        isPaid: options.isPaid,
      });
    }

    if (options.isHalfDayAllowed !== undefined) {
      queryBuilder.andWhere(
        'leavePolicy.isHalfDayAllowed = :isHalfDayAllowed',
        { isHalfDayAllowed: options.isHalfDayAllowed },
      );
    }

    if (options.sandwichRule !== undefined) {
      queryBuilder.andWhere('leavePolicy.sandwichRule = :sandwichRule', {
        sandwichRule: options.sandwichRule,
      });
    }

    if (options.requiresDocument !== undefined) {
      queryBuilder.andWhere(
        'leavePolicy.requiresDocument = :requiresDocument',
        { requiresDocument: options.requiresDocument },
      );
    }

    if (options.effectiveFrom) {
      queryBuilder.andWhere('leavePolicy.effectiveFrom >= :effectiveFrom', {
        effectiveFrom: options.effectiveFrom,
      });
    }

    if (options.effectiveTo) {
      queryBuilder.andWhere('leavePolicy.effectiveTo <= :effectiveTo', {
        effectiveTo: options.effectiveTo,
      });
    }

    queryBuilder.skip((options.page - 1) * options.limit).take(options.limit);

    const [items, total] = await queryBuilder.getManyAndCount();
    return { items, total };
  }

  async findWithLeaveTypeById(id: string): Promise<LeavePolicyEntity | null> {
    return this.repository
      .createQueryBuilder('leavePolicy')
      .innerJoinAndMapOne(
        'leavePolicy.leaveType',
        LeaveTypeEntity,
        'leaveType',
        'leaveType.id = leavePolicy.leaveTypeId AND leaveType.deletedAt IS NULL',
      )
      .where('leavePolicy.id = :id', { id })
      .getOne();
  }

  async findByLeaveTypeAndName(options: {
    leaveTypeId: string;
    name: string;
    excludePolicyId?: string;
  }): Promise<LeavePolicyEntity | null> {
    const queryBuilder = this.repository
      .createQueryBuilder('leavePolicy')
      .where('leavePolicy.leaveTypeId = :leaveTypeId', {
        leaveTypeId: options.leaveTypeId,
      })
      .andWhere('LOWER(leavePolicy.name) = LOWER(:name)', {
        name: options.name,
      });

    if (options.excludePolicyId) {
      queryBuilder.andWhere('leavePolicy.id != :excludePolicyId', {
        excludePolicyId: options.excludePolicyId,
      });
    }

    return queryBuilder.getOne();
  }

  async hasIncompatibleBalancesForRules(
    policyId: string,
    rules: LeavePolicyRuleSlabDto[],
  ): Promise<boolean> {
    const result = await this.repository.manager.query<
      Array<{ exists: boolean }>
    >(
      `
        SELECT EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_schema = 'public'
            AND table_name = 'leave_balances'
        ) AS exists
      `,
    );

    if (!result[0]?.exists) {
      return false;
    }

    const minAnnualQuota = Math.min(...rules.map((slab) => slab.annual_quota));
    const maxCarryForward = Math.max(
      ...rules.map((slab) => slab.carry_forward_max),
    );

    const incompatible = await this.repository.manager.query<
      Array<{ exists: boolean }>
    >(
      `
        SELECT EXISTS (
          SELECT 1
          FROM leave_balances
          WHERE leave_policy_id = $1
            AND (
              used_days > $2
              OR carry_forward_days > $3
            )
        ) AS exists
      `,
      [policyId, minAnnualQuota, maxCarryForward],
    );

    return incompatible[0]?.exists ?? false;
  }

  async findActivePoliciesForYearEndAllocation(
    date: Date,
  ): Promise<LeavePolicyEntity[]> {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const todayStr = `${date.getFullYear()}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    return this.repository
      .createQueryBuilder('leavePolicy')
      .where('leavePolicy.isActive = true')
      .andWhere('leavePolicy.deletedAt IS NULL')
      .andWhere('leavePolicy.effectiveTo >= :todayStr', { todayStr })
      .orderBy('leavePolicy.id', 'ASC')
      .getMany();
  }

  async findAllActiveNonDeleted(): Promise<LeavePolicyEntity[]> {
    return this.repository
      .createQueryBuilder('leavePolicy')
      .where('leavePolicy.isActive = true')
      .andWhere('leavePolicy.deletedAt IS NULL')
      .orderBy('leavePolicy.id', 'ASC')
      .getMany();
  }

  async findActivePoliciesEffectiveOn(date: Date): Promise<LeavePolicyEntity[]> {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const todayStr = `${date.getFullYear()}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    return this.repository
      .createQueryBuilder('leavePolicy')
      .where('leavePolicy.isActive = true')
      .andWhere('leavePolicy.deletedAt IS NULL')
      .andWhere('leavePolicy.effectiveFrom <= :todayStr', { todayStr })
      .andWhere('leavePolicy.effectiveTo >= :todayStr', { todayStr })
      .orderBy('leavePolicy.id', 'ASC')
      .getMany();
  }
}
