import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { NotificationTemplateEntity } from '../entities/notification-template.entity';

const SORT_COLUMN_MAP: Record<string, string> = {
  name: 'template.name',
  code: 'template.code',
  type: 'template.type',
  channel: 'template.channel',
  isActive: 'template.isActive',
  createdAt: 'template.createdAt',
  updatedAt: 'template.updatedAt',
};

@Injectable()
export class NotificationTemplateRepository {
  constructor(
    @InjectRepository(NotificationTemplateEntity)
    private readonly repository: Repository<NotificationTemplateEntity>,
  ) {}

  async create(
    entity: NotificationTemplateEntity,
  ): Promise<NotificationTemplateEntity> {
    return this.repository.save(entity);
  }

  async findAllPaginated(options: {
    page: number;
    limit: number;
    search?: string;
    type?: string;
    channel?: string;
    isActive?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ items: NotificationTemplateEntity[]; total: number }> {
    const sortBy = options.sortBy ?? 'createdAt';
    const sortOrder = (options.sortOrder ?? 'desc').toUpperCase() as
      | 'ASC'
      | 'DESC';

    const queryBuilder = this.repository
      .createQueryBuilder('template')
      .orderBy(
        SORT_COLUMN_MAP[sortBy] ?? SORT_COLUMN_MAP.createdAt,
        sortOrder,
      );

    if (options.search) {
      queryBuilder.andWhere(
        `
          (
            template.name ILIKE :search
            OR template.code ILIKE :search
            OR template.subject ILIKE :search
          )
        `,
        { search: `%${options.search}%` },
      );
    }

    if (options.type) {
      queryBuilder.andWhere('template.type = :type', { type: options.type });
    }

    if (options.channel) {
      queryBuilder.andWhere('template.channel = :channel', {
        channel: options.channel,
      });
    }

    if (options.isActive !== undefined) {
      queryBuilder.andWhere('template.isActive = :isActive', {
        isActive: options.isActive,
      });
    }

    queryBuilder.skip((options.page - 1) * options.limit).take(options.limit);

    const [items, total] = await queryBuilder.getManyAndCount();
    return { items, total };
  }

  async findById(id: string): Promise<NotificationTemplateEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByCode(
    code: string,
  ): Promise<NotificationTemplateEntity | null> {
    return this.repository.findOne({ where: { code } });
  }

  async findActiveByTypeAndChannel(options: {
    type: string;
    channel: string;
  }): Promise<NotificationTemplateEntity | null> {
    return this.repository.findOne({
      where: {
        type: options.type,
        channel: options.channel,
        isActive: true,
      },
    });
  }

  async update(
    id: string,
    partial: Partial<NotificationTemplateEntity>,
  ): Promise<void> {
    await this.repository.update(
      id,
      partial as QueryDeepPartialEntity<NotificationTemplateEntity>,
    );
  }

  async softDelete(id: string, deletedBy: string): Promise<void> {
    await this.repository.update(id, { deletedBy });
    await this.repository.softDelete(id);
  }
}
