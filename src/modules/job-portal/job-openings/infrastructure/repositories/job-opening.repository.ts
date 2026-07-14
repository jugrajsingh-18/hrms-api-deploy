import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import {
  JobOpeningFilterDto,
  JobOpeningSortBy,
} from '../../dto/job-opening-filter.dto';
import { JobOpeningEntity } from '../entities/job-opening.entity';

@Injectable()
export class JobOpeningRepository {
  constructor(
    @InjectRepository(JobOpeningEntity)
    private readonly repository: Repository<JobOpeningEntity>,
  ) {}

  async create(entity: JobOpeningEntity): Promise<JobOpeningEntity> {
    return this.repository.save(entity);
  }

  async findById(id: string): Promise<JobOpeningEntity | null> {
    return this.repository
      .createQueryBuilder('job')
      .where('job.id = :id', { id })
      .andWhere('job.deleted_at IS NULL')
      .getOne();
  }

  async findByIds(ids: string[]): Promise<JobOpeningEntity[]> {
    const uniqueIds = [...new Set(ids.filter(Boolean))];
    if (!uniqueIds.length) {
      return [];
    }

    return this.repository.find({
      where: {
        id: In(uniqueIds),
      },
      withDeleted: false,
    });
  }

  async findAll(
    query: JobOpeningFilterDto,
  ): Promise<{ entities: JobOpeningEntity[]; total: number }> {
    const queryBuilder = this.repository.createQueryBuilder('job');

    queryBuilder.where('job.deleted_at IS NULL');

    if (query.search) {
      queryBuilder.andWhere(
        '(job.name ILIKE :search OR job.description ILIKE :search)',
        {
          search: `%${query.search.trim()}%`,
        },
      );
    }

    if (query.isOpen !== undefined) {
      queryBuilder.andWhere('job.is_open = :isOpen', {
        isOpen: query.isOpen,
      });
    }

    if (query.createdFrom) {
      queryBuilder.andWhere('job.created_at >= :createdFrom', {
        createdFrom: query.createdFrom,
      });
    }

    if (query.createdTo) {
      queryBuilder.andWhere('job.created_at <= :createdTo', {
        createdTo: query.createdTo,
      });
    }

    const sortColumnMap: Record<JobOpeningSortBy, string> = {
      [JobOpeningSortBy.NAME]: 'job.name',
      [JobOpeningSortBy.IS_OPEN]: 'job.is_open',
      [JobOpeningSortBy.CREATED_AT]: 'job.created_at',
      [JobOpeningSortBy.UPDATED_AT]: 'job.updated_at',
    };

    const offset = (query.page - 1) * query.limit;
    const [entities, total] = await queryBuilder
      .orderBy(sortColumnMap[query.sortBy], query.sortOrder)
      .addOrderBy('job.id', 'DESC')
      .take(query.limit)
      .skip(offset)
      .getManyAndCount();

    return { entities, total };
  }

  async update(id: string, partial: Partial<JobOpeningEntity>): Promise<void> {
    await this.repository.update(
      id,
      partial as QueryDeepPartialEntity<JobOpeningEntity>,
    );
  }

  async softDelete(id: string, deletedBy: string): Promise<void> {
    await this.repository.update(id, { deletedBy });
    await this.repository.softDelete(id);
  }
}
