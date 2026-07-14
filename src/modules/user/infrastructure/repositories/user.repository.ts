import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { UserQueryDto, UserSortBy } from '../../dto/user-query.dto';
import { UserEntity } from '../entities/user.entity';

const USER_SORT_COLUMNS: Record<UserSortBy, string> = {
  [UserSortBy.CREATED_AT]: 'users.created_at',
  [UserSortBy.UPDATED_AT]: 'users.updated_at',
  [UserSortBy.FIRST_NAME]: 'users.first_name',
  [UserSortBy.LAST_NAME]: 'users.last_name',
  [UserSortBy.WORK_EMAIL]: 'users.work_email',
  [UserSortBy.EMPLOYEE_CODE]: 'users.employee_code',
  [UserSortBy.EMPLOYMENT_STATUS]: 'users.employment_status',
  [UserSortBy.JOINING_DATE]: 'users.joining_date',
  [UserSortBy.LAST_LOGIN_AT]: 'users.last_login_at',
};

@Injectable()
export class UserRepository {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(UserEntity)
    private readonly repository: Repository<UserEntity>,
  ) {}

  async runInTransaction<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction(work);
  }

  async create(
    entity: UserEntity,
    manager?: EntityManager,
  ): Promise<UserEntity> {
    const repository = manager
      ? manager.getRepository(UserEntity)
      : this.repository;
    return repository.save(entity);
  }

  async usersTableExists(): Promise<boolean> {
    const result = (await this.repository.query(
      'SELECT to_regclass(\'users\') IS NOT NULL AS "exists"',
    )) as Array<{ exists: boolean }>;

    return result[0]?.exists ?? false;
  }

  async findAll(
    query: UserQueryDto,
  ): Promise<{ entities: UserEntity[]; total: number }> {
    const queryBuilder = this.repository.createQueryBuilder('users');
    const search = query.search?.trim();

    if (search) {
      queryBuilder.andWhere(
        `(${[
          'users.first_name ILIKE :search',
          'users.last_name ILIKE :search',
          "CONCAT(users.first_name, ' ', users.last_name) ILIKE :search",
          'users.work_email ILIKE :search',
          'users.username ILIKE :search',
          'users.employee_code ILIKE :search',
        ].join(' OR ')})`,
        { search: `%${search}%` },
      );
    }
    if (query.employmentStatus) {
      queryBuilder.andWhere('users.employment_status = :employmentStatus', {
        employmentStatus: query.employmentStatus,
      });
    }
    if (query.employmentType) {
      queryBuilder.andWhere('users.employment_type = :employmentType', {
        employmentType: query.employmentType,
      });
    }
    if (query.departmentId) {
      queryBuilder.andWhere('users.department_id = :departmentId', {
        departmentId: query.departmentId,
      });
    }
    if (query.designationId) {
      queryBuilder.andWhere('users.designation_id = :designationId', {
        designationId: query.designationId,
      });
    }
    if (query.managerId) {
      queryBuilder.andWhere('users.manager_id = :managerId', {
        managerId: query.managerId,
      });
    }
    if (query.roleId) {
      queryBuilder.andWhere(
        `EXISTS (
          SELECT 1
          FROM role_user_permissions rup
          WHERE rup.user_id = users.id
            AND rup.role_id = :roleId
        )`,
        { roleId: query.roleId },
      );
    }
    if (query.isSuperAdmin !== undefined) {
      queryBuilder.andWhere('users.is_super_admin = :isSuperAdmin', {
        isSuperAdmin: query.isSuperAdmin,
      });
    }

    const [entities, total] = await queryBuilder
      .orderBy(USER_SORT_COLUMNS[query.sortBy], query.sortOrder)
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return { entities, total };
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.repository.findOne({ where: { id } });
  }
  async findByIds(ids: string[]): Promise<UserEntity[]> {
    const uniqueIds = [...new Set(ids.filter(Boolean))];
    if (uniqueIds.length === 0) return [];

    return this.repository.find({
      where: {
        id: In(uniqueIds),
      },
      withDeleted: true,
    });
  }

  async findActiveByIds(ids: string[]): Promise<UserEntity[]> {
    if (ids.length === 0) {
      return [];
    }

    return this.repository.find({
      where: { id: In(ids) },
    });
  }

  async findByWorkEmail(workEmail: string): Promise<UserEntity | null> {
    return this.repository.findOne({ where: { workEmail } });
  }

  async findByWorkEmailIncludingDeleted(
    workEmail: string,
  ): Promise<UserEntity | null> {
    return this.repository.findOne({ where: { workEmail }, withDeleted: true });
  }

  async findByEmployeeCode(employeeCode: string): Promise<UserEntity | null> {
    return this.repository.findOne({ where: { employeeCode } });
  }

  async findByEmployeeCodeIncludingDeleted(
    employeeCode: string,
  ): Promise<UserEntity | null> {
    return this.repository.findOne({
      where: { employeeCode },
      withDeleted: true,
    });
  }

  async lockEmployeeCodeGeneration(manager: EntityManager): Promise<void> {
    await manager.query(
      `SELECT pg_advisory_xact_lock(hashtext('users_employee_code_sequence'))`,
    );
  }

  async findLastNumericEmployeeCode(
    manager: EntityManager,
  ): Promise<string | null> {
    const row = await manager
      .getRepository(UserEntity)
      .createQueryBuilder('users')
      .withDeleted()
      .select('users.employee_code', 'employeeCode')
      .where("users.employee_code ~ '^[0-9]+$'")
      .orderBy('LENGTH(users.employee_code)', 'DESC')
      .addOrderBy('users.employee_code', 'DESC')
      .limit(1)
      .getRawOne<{ employeeCode: string }>();

    return row?.employeeCode ?? null;
  }

  async findSuperAdmin(): Promise<UserEntity | null> {
    return this.repository.findOne({ where: { isSuperAdmin: true } });
  }

  async findByIdsIncludingDeleted(userIds: string[]): Promise<UserEntity[]> {
    if (!userIds.length) {
      return [];
    }

    return this.repository.find({
      where: { id: In(userIds) },
      withDeleted: true,
    });
  }

  async findByWorkEmailWithPassword(
    workEmail: string,
  ): Promise<UserEntity | null> {
    return this.repository
      .createQueryBuilder('users')
      .addSelect('users.passwordHash')
      .where('users.work_email = :workEmail', { workEmail })
      .andWhere('users.deleted_at IS NULL')
      .getOne();
  }

  async update(
    userId: string,
    partial: Partial<UserEntity>,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager
      ? manager.getRepository(UserEntity)
      : this.repository;
    await repository.update(
      userId,
      partial as QueryDeepPartialEntity<UserEntity>,
    );
  }

  async updateLastLoginAt(userId: string, loginAt: Date): Promise<void> {
    await this.repository.update(userId, { lastLoginAt: loginAt });
  }

  async softDelete(userId: string, deletedBy: string): Promise<void> {
    await this.repository.update(userId, { deletedBy });
    await this.repository.softDelete(userId);
  }

  async countActiveEmployees(): Promise<number> {
    return this.repository
      .createQueryBuilder('users')
      .where('users.deleted_at IS NULL')
      .andWhere('users.employment_status = :status', { status: 'active' })
      .getCount();
  }

  async findActiveEmployeesBatch(
    offset: number,
    limit: number,
  ): Promise<UserEntity[]> {
    return this.repository
      .createQueryBuilder('users')
      .where('users.deleted_at IS NULL')
      .andWhere('users.employment_status = :status', { status: 'active' })
      .orderBy('users.id', 'ASC')
      .skip(offset)
      .take(limit)
      .getMany();
  }
}
