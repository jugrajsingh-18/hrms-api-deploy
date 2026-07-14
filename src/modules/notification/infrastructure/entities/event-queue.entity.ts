import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Index('IDX_event_queue_claim', ['status', 'isHandled', 'isProcessing', 'createdAt'])
@Index('IDX_event_queue_type_status', ['type', 'status'])
@Entity({ name: 'event_queue' })
export class EventQueueEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  type: string;

  @Column({ type: 'jsonb' })
  data: Record<string, unknown>;

  @Column({ name: 'is_handled', default: false })
  isHandled: boolean;

  @Column({ name: 'is_processing', default: false })
  isProcessing: boolean;

  @Column({ name: 'send_immediate', default: false })
  sendImmediate: boolean;

  @Column({ default: 0 })
  retry: number;

  @Column({ type: 'jsonb', nullable: true })
  failure?: Record<string, unknown> | null;

  @Column()
  status: string;

  @Column({ name: 'sent_audience', type: 'jsonb', nullable: true })
  sentAudience?: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string | null;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string | null;
}
