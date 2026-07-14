import {
  AuditAction,
  AuditLogDomain,
  AuditSource,
} from '../domain/audit-log.domain';
import { AuditLogResponseDto } from '../dto/audit-log-response.dto';
import { AuditLogEntity } from '../infrastructure/entities/audit-log.entity';

export class AuditLogMapper {
  static toDomain(entity: AuditLogEntity): AuditLogDomain {
    return new AuditLogDomain({
      id: entity.id,
      actorUserId: entity.actorUserId,
      actorRoleSnapshot: entity.actorRoleSnapshot,
      module: entity.module,
      entityType: entity.entityType,
      entityId: entity.entityId,
      action: entity.action as AuditAction,
      diff: entity.diff,
      ipAddress: entity.ipAddress,
      userAgent: entity.userAgent,
      requestId: entity.requestId,
      source: entity.source as AuditSource,
      createdAt: entity.createdAt,
    });
  }

  static toEntity(domain: AuditLogDomain): AuditLogEntity {
    const entity = new AuditLogEntity();
    entity.id = domain.id ?? entity.id;
    entity.actorUserId = domain.actorUserId;
    entity.actorRoleSnapshot = domain.actorRoleSnapshot;
    entity.module = domain.module;
    entity.entityType = domain.entityType;
    entity.entityId = domain.entityId;
    entity.action = domain.action;
    entity.diff = domain.diff;
    entity.ipAddress = domain.ipAddress;
    entity.userAgent = domain.userAgent;
    entity.requestId = domain.requestId;
    entity.source = domain.source;
    return entity;
  }

  static toResponse(domain: AuditLogDomain): AuditLogResponseDto {
    return {
      id: domain.id ?? '',
      actorUserId: domain.actorUserId,
      actorRoleSnapshot: domain.actorRoleSnapshot,
      module: domain.module,
      entityType: domain.entityType,
      entityId: domain.entityId,
      action: domain.action,
      diff: domain.diff,
      ipAddress: domain.ipAddress,
      userAgent: domain.userAgent,
      requestId: domain.requestId,
      source: domain.source,
      createdAt: domain.createdAt ?? new Date(),
    };
  }
}
