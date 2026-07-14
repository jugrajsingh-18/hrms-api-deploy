import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Index('UQ_leave_types_code', ['code'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Index('UQ_leave_types_name', ['name'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Index('UQ_leave_types_color_hex', ['colorHex'], {
  unique: true,
  where: '"deleted_at" IS NULL AND "color_hex" IS NOT NULL',
})
@Entity({ name: 'leave_types' })
export class LeaveTypeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  code: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'color_hex', type: 'varchar', nullable: true })
  colorHex?: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string;

  @Column({ name: 'deleted_by', type: 'uuid', nullable: true })
  deletedBy?: string;
}
