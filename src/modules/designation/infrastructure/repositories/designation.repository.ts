import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { DesignationEntity } from '../entities/designation.entity';

const SORT_COLUMN_MAP: Record<string, string> = {
  name: 'designation.name',
  departmentId: 'designation.departmentId',
  createdAt: 'designation.createdAt',
  updatedAt: 'designation.updatedAt',
};

@Injectable()
export class DesignationRepository {
  constructor(
    @InjectRepository(DesignationEntity)
    private readonly repository: Repository<DesignationEntity>,
  ) {}

  async create(entity: DesignationEntity): Promise<DesignationEntity> {
    return this.repository.save(entity);
  }

  async findAllPaginated(options: {
    page: number;
    limit: number;
    search?: string;
    departmentId?: string;
    created?: string;
    sortBy?: 'name' | 'departmentId' | 'createdAt' | 'updatedAt';
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ items: DesignationEntity[]; total: number }> {
    const sortBy = options.sortBy ?? 'createdAt';
    const sortOrder = (options.sortOrder ?? 'desc').toUpperCase() as
      | 'ASC'
      | 'DESC';
    const sortColumn = SORT_COLUMN_MAP[sortBy] ?? SORT_COLUMN_MAP.createdAt;

    const queryBuilder = this.repository
      .createQueryBuilder('designation')
      .orderBy(sortColumn, sortOrder);

    if (options.departmentId) {
      queryBuilder.andWhere('designation.departmentId = :departmentId', {
        departmentId: options.departmentId,
      });
    }

    if (options.search) {
      queryBuilder.andWhere('designation.name ILIKE :search', {
        search: `%${options.search}%`,
      });
    }

    if (options.created) {
      const datePart = options.created.slice(0, 10);
      queryBuilder.andWhere(
        'designation.createdAt >= :createdFrom AND designation.createdAt <= :createdTo',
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

  async findById(id: string): Promise<DesignationEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByName(name: string): Promise<DesignationEntity | null> {
    return this.repository
      .createQueryBuilder('designation')
      .where('LOWER(designation.name) = LOWER(:name)', { name })
      .getOne();
  }

  async update(
    designationId: string,
    partial: Partial<DesignationEntity>,
  ): Promise<void> {
    await this.repository.update(
      designationId,
      partial as QueryDeepPartialEntity<DesignationEntity>,
    );
  }

  async softDelete(designationId: string, deletedBy: string): Promise<void> {
    await this.repository.update(designationId, { deletedBy });
    await this.repository.softDelete(designationId);
  }
}
