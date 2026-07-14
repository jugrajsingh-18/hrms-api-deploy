import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { RoleQueryDto, RoleSortBy } from '../../dto/role-query.dto';
import { RoleEntity } from '../entities/role.entity';

const ROLE_SORT_COLUMNS: Record<RoleSortBy, string> = {
  [RoleSortBy.NAME]: 'roles.name',
  [RoleSortBy.IDENTIFIER]: 'roles.identifier',
};

@Injectable()
export class RoleRepository {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly repository: Repository<RoleEntity>,
  ) {}

  async create(entity: RoleEntity): Promise<RoleEntity> {
    return this.repository.save(entity);
  }

  async findAll(
    query: RoleQueryDto,
  ): Promise<{ entities: RoleEntity[]; total: number }> {
    const queryBuilder = this.repository.createQueryBuilder('roles');
    const search = query.search?.trim();

    if (search) {
      queryBuilder.andWhere(
        `(${[
          'roles.name ILIKE :search',
          'roles.identifier ILIKE :search',
          'roles.description ILIKE :search',
        ].join(' OR ')})`,
        { search: `%${search}%` },
      );
    }
    if (query.identifier) {
      queryBuilder.andWhere('roles.identifier = :identifier', {
        identifier: query.identifier,
      });
    }

    const [entities, total] = await queryBuilder
      .orderBy(ROLE_SORT_COLUMNS[query.sortBy], query.sortOrder)
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return { entities, total };
  }

  async findById(id: string): Promise<RoleEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByName(name: string): Promise<RoleEntity | null> {
    return this.repository.findOne({ where: { name } });
  }

  async findByIdentifier(identifier: string): Promise<RoleEntity | null> {
    return this.repository.findOne({ where: { identifier } });
  }

  async findByIds(roleIds: string[]): Promise<RoleEntity[]> {
    if (!roleIds.length) {
      return [];
    }

    return this.repository.find({
      where: {
        id: In(roleIds),
      },
    });
  }

  async update(roleId: string, partial: Partial<RoleEntity>): Promise<void> {
    await this.repository.update(
      roleId,
      partial as QueryDeepPartialEntity<RoleEntity>,
    );
  }

  async delete(roleId: string): Promise<void> {
    await this.repository.delete(roleId);
  }
}
