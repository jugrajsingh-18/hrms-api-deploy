import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Index(
  'UQ_notification_queue_event_recipient_channel_type',
  ['eventId', 'recipientUserId', 'channel', 'type'],
  { unique: true },
)
@Index('IDX_notification_queue_claim', ['status', 'isSent', 'channel', 'createdAt'])
@Entity({ name: 'notification_queue' })
export class NotificationQueueEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @Column({ name: 'recipient_user_id', type: 'uuid' })
  recipientUserId: string;

  @Column()
  channel: string;

  @Column()
  type: string;

  @Column({ name: 'is_sent', default: false })
  isSent: boolean;

  @Column({ name: 'is_immediate', default: false })
  isImmediate: boolean;

  @Column({ name: 'is_read', default: false })
  isRead: boolean;

  @Column({ type: 'text' })
  body: string;

  @Column({ default: 0 })
  retry: number;

  @Column()
  status: string;

  @Column({ type: 'varchar' })
  subject: string;

  @Column({ type: 'varchar', nullable: true })
  contact?: string | null;

  @Column({ name: 'link_url', type: 'varchar', nullable: true })
  linkUrl?: string | null;

  @Column({ type: 'jsonb', nullable: true })
  failure?: Record<string, unknown> | null;

  @Column({ name: 'read_at', type: 'timestamptz', nullable: true })
  readAt?: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string | null;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string | null;
}
