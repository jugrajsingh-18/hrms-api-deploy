import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogQueryDto } from '../../dto/audit-log-query.dto';
import { AuditLogEntity } from '../entities/audit-log.entity';

@Injectable()
export class AuditLogRepository {
  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly repository: Repository<AuditLogEntity>,
  ) {}

  async create(entity: AuditLogEntity): Promise<AuditLogEntity> {
    return this.repository.save(entity);
  }

  async findAll(
    query: AuditLogQueryDto,
  ): Promise<{ entities: AuditLogEntity[]; total: number }> {
    const queryBuilder = this.repository.createQueryBuilder('auditLog');

    if (query.actorUserId) {
      queryBuilder.andWhere('auditLog.actor_user_id = :actorUserId', {
        actorUserId: query.actorUserId,
      });
    }
    if (query.module) {
      queryBuilder.andWhere('auditLog.module = :module', {
        module: query.module,
      });
    }
    if (query.entityType) {
      queryBuilder.andWhere('auditLog.entity_type = :entityType', {
        entityType: query.entityType,
      });
    }
    if (query.entityId) {
      queryBuilder.andWhere('auditLog.entity_id = :entityId', {
        entityId: query.entityId,
      });
    }
    if (query.action) {
      queryBuilder.andWhere('auditLog.action = :action', {
        action: query.action,
      });
    }
    if (query.source) {
      queryBuilder.andWhere('auditLog.source = :source', {
        source: query.source,
      });
    }
    if (query.from) {
      queryBuilder.andWhere('auditLog.created_at >= :from', {
        from: query.from,
      });
    }
    if (query.to) {
      queryBuilder.andWhere('auditLog.created_at <= :to', { to: query.to });
    }

    const [entities, total] = await queryBuilder
      .orderBy('auditLog.created_at', 'DESC')
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return { entities, total };
  }

  async findLatestByEntity(
    module: string,
    entityType: string,
    entityId: string,
  ): Promise<AuditLogEntity | null> {
    return this.repository
      .createQueryBuilder('auditLog')
      .where('auditLog.module = :module', { module })
      .andWhere('auditLog.entity_type = :entityType', { entityType })
      .andWhere('auditLog.entity_id = :entityId', { entityId })
      .orderBy('auditLog.created_at', 'DESC')
      .getOne();
  }
}
