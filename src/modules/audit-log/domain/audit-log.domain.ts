export type AuditJsonRecord = Record<string, unknown>;

export enum AuditAction {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
}

export enum AuditSource {
  API = 'api',
  SYSTEM = 'system',
}

export type AuditLogDomainProps = {
  id?: string;
  actorUserId?: string;
  actorRoleSnapshot?: string;
  module: string;
  entityType: string;
  entityId: string;
  action: AuditAction;
  diff?: AuditJsonRecord;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  source: AuditSource;
  createdAt?: Date;
};

export class AuditLogDomain {
  id?: string;
  actorUserId?: string;
  actorRoleSnapshot?: string;
  module: string;
  entityType: string;
  entityId: string;
  action: AuditAction;
  diff?: AuditJsonRecord;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  source: AuditSource;
  createdAt?: Date;

  constructor(props: AuditLogDomainProps) {
    this.id = props.id;
    this.actorUserId = props.actorUserId;
    this.actorRoleSnapshot = props.actorRoleSnapshot;
    this.module = props.module;
    this.entityType = props.entityType;
    this.entityId = props.entityId;
    this.action = props.action;
    this.diff = props.diff;
    this.ipAddress = props.ipAddress;
    this.userAgent = props.userAgent;
    this.requestId = props.requestId;
    this.source = props.source;
    this.createdAt = props.createdAt;
  }
}
