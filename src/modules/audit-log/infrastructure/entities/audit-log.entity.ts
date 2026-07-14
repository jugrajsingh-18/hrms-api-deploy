import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

type JsonRecord = Record<string, unknown>;

@Entity({ name: 'audit_logs' })
@Index('IDX_audit_logs_entity', ['entityType', 'entityId'])
@Index('IDX_audit_logs_module_action', ['module', 'action'])
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId?: string;

  @Column({ name: 'actor_role_snapshot', nullable: true })
  actorRoleSnapshot?: string;

  @Column()
  module: string;

  @Column({ name: 'entity_type' })
  entityType: string;

  @Column({ name: 'entity_id', type: 'uuid' })
  entityId: string;

  @Column()
  action: string;

  @Column({ name: 'diff_jsonb', type: 'jsonb', nullable: true })
  diff?: JsonRecord;

  @Column({ name: 'ip_address', nullable: true })
  ipAddress?: string;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent?: string;

  @Index()
  @Column({ name: 'request_id', type: 'uuid', nullable: true })
  requestId?: string;

  @Column()
  source: string;

  @Index()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
