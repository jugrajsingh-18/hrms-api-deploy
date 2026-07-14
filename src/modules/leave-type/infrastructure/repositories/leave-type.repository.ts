import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { LeaveTypeEntity } from '../entities/leave-type.entity';

const SORT_COLUMN_MAP: Record<string, string> = {
  name: 'leaveType.name',
  code: 'leaveType.code',
  isActive: 'leaveType.isActive',
  createdAt: 'leaveType.createdAt',
  updatedAt: 'leaveType.updatedAt',
};

@Injectable()
export class LeaveTypeRepository {
  constructor(
    @InjectRepository(LeaveTypeEntity)
    private readonly repository: Repository<LeaveTypeEntity>,
  ) {}

  async create(entity: LeaveTypeEntity): Promise<LeaveTypeEntity> {
    return this.repository.save(entity);
  }

  async findAllPaginated(options: {
    page: number;
    limit: number;
    search?: string;
    includeInactive?: boolean;
    isActive?: boolean;
    created?: string;
    sortBy?: 'name' | 'code' | 'isActive' | 'createdAt' | 'updatedAt';
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ items: LeaveTypeEntity[]; total: number }> {
    const sortBy = options.sortBy ?? 'createdAt';
    const sortOrder = (options.sortOrder ?? 'desc').toUpperCase() as
      | 'ASC'
      | 'DESC';
    const sortColumn = SORT_COLUMN_MAP[sortBy] ?? SORT_COLUMN_MAP.createdAt;

    const queryBuilder = this.repository
      .createQueryBuilder('leaveType')
      .orderBy(sortColumn, sortOrder);

    if (options.isActive !== undefined) {
      queryBuilder.andWhere('leaveType.isActive = :isActive', {
        isActive: options.isActive,
      });
    } else if (!options.includeInactive) {
      queryBuilder.andWhere('leaveType.isActive = :isActive', {
        isActive: true,
      });
    }

    if (options.search) {
      queryBuilder.andWhere(
        '(leaveType.name ILIKE :search OR leaveType.code ILIKE :search)',
        { search: `%${options.search}%` },
      );
    }

    if (options.created) {
      const datePart = options.created.slice(0, 10);
      queryBuilder.andWhere(
        'leaveType.createdAt >= :createdFrom AND leaveType.createdAt <= :createdTo',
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

  async findById(id: string): Promise<LeaveTypeEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findAllActiveNonDeleted(): Promise<LeaveTypeEntity[]> {
    return this.repository
      .createQueryBuilder('leaveType')
      .where('leaveType.isActive = :isActive', { isActive: true })
      .andWhere('leaveType.deletedAt IS NULL')
      .orderBy('leaveType.name', 'ASC')
      .getMany();
  }

  async findByName(name: string): Promise<LeaveTypeEntity | null> {
    return this.repository
      .createQueryBuilder('leaveType')
      .where('LOWER(leaveType.name) = LOWER(:name)', { name })
      .getOne();
  }

  async findByCode(code: string): Promise<LeaveTypeEntity | null> {
    return this.repository.findOne({ where: { code } });
  }

  async findByColorHex(colorHex: string): Promise<LeaveTypeEntity | null> {
    return this.repository.findOne({ where: { colorHex } });
  }

  async update(
    leaveTypeId: string,
    partial: Partial<LeaveTypeEntity>,
  ): Promise<void> {
    await this.repository.update(
      leaveTypeId,
      partial as QueryDeepPartialEntity<LeaveTypeEntity>,
    );
  }

  async softDelete(leaveTypeId: string, deletedBy: string): Promise<void> {
    await this.repository.update(leaveTypeId, { deletedBy });
    await this.repository.softDelete(leaveTypeId);
  }
}
