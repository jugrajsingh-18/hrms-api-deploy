import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { DepartmentEntity } from '../entities/department.entity';

const SORT_COLUMN_MAP: Record<string, string> = {
  name: 'department.name',
  createdAt: 'department.createdAt',
  updatedAt: 'department.updatedAt',
};

@Injectable()
export class DepartmentRepository {
  constructor(
    @InjectRepository(DepartmentEntity)
    private readonly repository: Repository<DepartmentEntity>,
  ) {}

  async create(entity: DepartmentEntity): Promise<DepartmentEntity> {
    return this.repository.save(entity);
  }

  async findAllPaginated(options: {
    page: number;
    limit: number;
    search?: string;
    created?: string;
    sortBy?: 'name' | 'createdAt' | 'updatedAt';
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ items: DepartmentEntity[]; total: number }> {
    const sortBy = options.sortBy ?? 'createdAt';
    const sortOrder = (options.sortOrder ?? 'desc').toUpperCase() as
      | 'ASC'
      | 'DESC';
    const sortColumn = SORT_COLUMN_MAP[sortBy] ?? SORT_COLUMN_MAP.createdAt;

    const queryBuilder = this.repository
      .createQueryBuilder('department')
      .orderBy(sortColumn, sortOrder);

    if (options.search) {
      queryBuilder.andWhere('department.name ILIKE :search', {
        search: `%${options.search}%`,
      });
    }

    if (options.created) {
      const datePart = options.created.slice(0, 10);
      queryBuilder.andWhere(
        'department.createdAt >= :createdFrom AND department.createdAt <= :createdTo',
        {
          createdFrom: `${datePart}T00:00:00.000Z`,
          createdTo: `${datePart}T23:59:59.999Z`,
        },
      );
    }

    queryBuilder.skip((options.page - 1) * options.limit).take(options.limit);
    const [items, total] = await queryBuilder.getManyAndCount();
    return { items, total };
  }

  async findById(id: string): Promise<DepartmentEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByName(name: string): Promise<DepartmentEntity | null> {
    return this.repository
      .createQueryBuilder('department')
      .where('LOWER(department.name) = LOWER(:name)', { name })
      .getOne();
  }

  async update(
    departmentId: string,
    partial: Partial<DepartmentEntity>,
  ): Promise<void> {
    await this.repository.update(
      departmentId,
      partial as QueryDeepPartialEntity<DepartmentEntity>,
    );
  }

  async softDelete(departmentId: string, deletedBy: string): Promise<void> {
    await this.repository.update(departmentId, { deletedBy });
    await this.repository.softDelete(departmentId);
  }
}
