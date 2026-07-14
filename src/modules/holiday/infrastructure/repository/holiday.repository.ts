import { Injectable } from '@nestjs/common';
import { HolidayEntity } from '../entities/holiday.entity';
import { In, Not, ILike, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { HolidayQueryDto } from '../../dto/holiday-query.dto';
import { UserRepository } from 'src/modules/user/infrastructure/repositories/user.repository';
@Injectable()
export class HolidayRepository {
  constructor(
    @InjectRepository(HolidayEntity)
    private readonly repository: Repository<HolidayEntity>,
    private readonly userRepository: UserRepository,
  ) {}
  async create(entity: HolidayEntity): Promise<HolidayEntity> {
    return this.repository.save(entity);
  }

  async findByNameAndDate(
    name: string,
    year: number,
  ): Promise<HolidayEntity | null> {
    return this.repository.findOne({
      where: {
        name: ILike(name),
        year,
      },
    });
  }

  async getAllHolidays(
    query: HolidayQueryDto,
  ): Promise<[HolidayEntity[], number]> {
    const {
      page = 1,
      limit = 10,
      search,
      year,
      isOptional,
      dateFrom,
      isActive,
      dateTo,
      sortBy = 'holidayDate',
      sortOrder = 'ASC',
    } = query;
    const qb = this.repository.createQueryBuilder('holiday');

    if (search) {
      qb.andWhere('LOWER(holiday.name) LIKE LOWER(:search)', {
        search: `%${search}%`,
      });
    }

    if (year !== undefined) {
      qb.andWhere('holiday.year = :year', { year });
    }

    if (isOptional !== undefined) {
      qb.andWhere('holiday.is_optional = :isOptional', { isOptional });
    }
    if (isActive !== undefined) {
      qb.andWhere('holiday.is_active = :isActive', { isActive });
    }
    if (dateFrom) {
      qb.andWhere('holiday.holiday_date >= :dateFrom', { dateFrom });
    }

    if (dateTo) {
      qb.andWhere('holiday.holiday_date <= :dateTo', { dateTo });
    }

    const sortMap: Record<string, string> = {
      name: 'holiday.name',
      holidayDate: 'holiday.holiday_date',
      year: 'holiday.year',
      isOptional: 'holiday.is_optional',
      isActive: 'holiday.is_active',
      createdAt: 'holiday.created_at',
      updatedAt: 'holiday.updated_at',
    };

    const sortColumn = sortMap[sortBy] || 'holiday.holiday_date';
    const validSortOrder = sortOrder?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    console.log(sortOrder);
    qb.orderBy(sortColumn, validSortOrder);
    qb.skip((page - 1) * limit).take(limit);

    return qb.getManyAndCount();
  }

  async getHolidayById(id: string): Promise<HolidayEntity | null> {
    const response = await this.repository.findOne({
      where: { id },
    });
    return response;
  }

  async findDuplicate(
    name: string,
    newYear: number,
    excludeId: string,
  ): Promise<boolean> {
    return this.repository.exists({
      where: {
        name: name,
        year: newYear,
        id: Not(excludeId),
      },
    });
  }

  async save(entity: HolidayEntity): Promise<HolidayEntity> {
    return this.repository.save(entity);
  }

  async softDelete(id: string, deletedBy: string): Promise<void> {
    await this.repository.update(id, { deletedBy });
    await this.repository.softDelete(id);
  }
  async bulkCreateWithTransaction(
    entities: HolidayEntity[],
  ): Promise<HolidayEntity[]> {
    return this.repository.manager.transaction(
      async (transactionalEntityManager) => {
        return transactionalEntityManager.save(HolidayEntity, entities);
      },
    );
  }

  async findByYears(years: number[]): Promise<HolidayEntity[]> {
    if (years.length === 0) return [];
    return this.repository.find({
      where: {
        year: In(years),
      },
    });
  }

  async findByYear(year: number): Promise<HolidayEntity[]> {
    return this.repository.find({
      where: { year },
      order: { holidayDate: 'ASC' },
    });
  }

  async findActiveMandatoryInRange(
    dateFrom: string,
    dateTo: string,
  ): Promise<HolidayEntity[]> {
    return this.repository
      .createQueryBuilder('holiday')
      .where('holiday.is_active = :isActive', { isActive: true })
      .andWhere('holiday.is_optional = :isOptional', { isOptional: false })
      .andWhere('holiday.holiday_date >= :dateFrom', { dateFrom })
      .andWhere('holiday.holiday_date <= :dateTo', { dateTo })
      .andWhere('holiday.deleted_at IS NULL')
      .orderBy('holiday.holiday_date', 'ASC')
      .getMany();
  }

  async getHolidaysByIds(ids: string[]): Promise<HolidayEntity[]> {
    return this.repository.find({
      where: { id: In(ids) },
    });
  }

  async bulkUpdateStatus(
    ids: string[],
    isActive: boolean,
    updatedBy: string,
  ): Promise<void> {
    await this.repository.update({ id: In(ids) }, { isActive, updatedBy });
  }

  async getHolidaysByIdsWithDeleted(ids: string[]): Promise<HolidayEntity[]> {
    return this.repository.find({
      where: { id: In(ids) },
      withDeleted: true,
    });
  }

  async bulkSoftDelete(ids: string[], deletedBy: string): Promise<void> {
    await this.repository.update({ id: In(ids) }, { updatedBy: deletedBy });

    await this.repository.softDelete({ id: In(ids) });
  }
}
