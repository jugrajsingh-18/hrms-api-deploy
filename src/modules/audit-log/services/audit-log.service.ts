import { Injectable } from '@nestjs/common';
import { RequestContextService } from '../../../common/request-context/request-context.service';
import {
  AuditAction,
  AuditJsonRecord,
  AuditLogDomain,
  AuditSource,
} from '../domain/audit-log.domain';
import { AuditLogQueryDto } from '../dto/audit-log-query.dto';
import {
  AuditLogListResponseDto,
  AuditLogResponseDto,
} from '../dto/audit-log-response.dto';
import { AuditLogRepository } from '../infrastructure/repositories/audit-log.repository';
import { AuditLogMapper } from '../mapper/audit-log.mapper';

export type AuditActor = {
  id: string;
  roleIds?: string[];
  isSuperAdmin?: boolean;
};

export type RecordAuditChange = {
  actor?: AuditActor;
  module: string;
  entityType: string;
  entityId: string;
  action: AuditAction;
  before?: unknown;
  after?: unknown;
  source?: AuditSource;
};

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|authorization|cookie/i;

@Injectable()
export class AuditLogService {
  constructor(
    private readonly auditLogRepository: AuditLogRepository,
    private readonly requestContextService: RequestContextService,
  ) {}

  async recordChange(change: RecordAuditChange): Promise<void> {
    const requestContext = this.requestContextService.get();
    const domain = new AuditLogDomain({
      actorUserId: change.actor?.id,
      actorRoleSnapshot: this.getRoleSnapshot(change.actor),
      module: change.module,
      entityType: change.entityType,
      entityId: change.entityId,
      action: change.action,
      diff: this.buildDiff(change.before, change.after),
      ipAddress: requestContext?.ipAddress,
      userAgent: requestContext?.userAgent,
      requestId: requestContext?.requestId,
      source: change.source ?? AuditSource.API,
    });

    await this.auditLogRepository.create(AuditLogMapper.toEntity(domain));
  }

  async findAll(query: AuditLogQueryDto): Promise<AuditLogListResponseDto> {
    const { entities, total } = await this.auditLogRepository.findAll(query);
    return {
      items: entities.map((entity) =>
        AuditLogMapper.toResponse(AuditLogMapper.toDomain(entity)),
      ),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async findLatestByEntity(
    module: string,
    entityType: string,
    entityId: string,
  ): Promise<AuditLogResponseDto | undefined> {
    const entity = await this.auditLogRepository.findLatestByEntity(
      module,
      entityType,
      entityId,
    );

    return entity
      ? AuditLogMapper.toResponse(AuditLogMapper.toDomain(entity))
      : undefined;
  }

  private getRoleSnapshot(actor?: AuditActor): string | undefined {
    if (!actor) return undefined;
    if (actor.isSuperAdmin) return 'super_admin';
    return actor.roleIds?.length ? [...actor.roleIds].sort().join(',') : undefined;
  }

  private buildDiff(before: unknown, after: unknown): AuditJsonRecord | undefined {
    const sanitizedBefore = this.sanitize(before);
    const sanitizedAfter = this.sanitize(after);
    const beforeRecord = this.toRecord(sanitizedBefore);
    const afterRecord = this.toRecord(sanitizedAfter);
    const keys = new Set([
      ...Object.keys(beforeRecord ?? {}),
      ...Object.keys(afterRecord ?? {}),
    ]);
    const changes: AuditJsonRecord = {};

    for (const key of keys) {
      const beforeValue = beforeRecord?.[key];
      const afterValue = afterRecord?.[key];
      if (JSON.stringify(beforeValue) === JSON.stringify(afterValue)) continue;

      changes[key] = {
        ...(beforeValue === undefined ? {} : { before: beforeValue }),
        ...(afterValue === undefined ? {} : { after: afterValue }),
      };
    }

    return Object.keys(changes).length ? changes : undefined;
  }

  private sanitize(value: unknown): unknown {
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map((item) => this.sanitize(item));
    if (!value || typeof value !== 'object') return value;

    return Object.fromEntries(
      Object.entries(value).flatMap(([key, nestedValue]) =>
        SENSITIVE_KEY_PATTERN.test(key)
          ? []
          : [[key, this.sanitize(nestedValue)]],
      ),
    );
  }

  private toRecord(value: unknown): AuditJsonRecord | undefined {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as AuditJsonRecord)
      : undefined;
  }
}
