import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CandidateEntity } from '../../../infrastructure/entities/candidate.entity';

@Entity({ name: 'jp_candidate_history' })
@Index('IDX_jp_candidate_history_candidate_id', ['candidateId'])
@Index('IDX_jp_candidate_history_action', ['action'])
@Index('IDX_jp_candidate_history_created_by', ['createdBy'])
@Index('IDX_jp_candidate_history_created_at', ['createdAt'])
@Index('IDX_jp_candidate_history_deleted_at', ['deletedAt'])
@Index('IDX_jp_candidate_history_legacy_mongo_id_unique', ['legacyMongoId'], {
  unique: true,
  where: '"legacy_mongo_id" IS NOT NULL',
})
export class CandidateHistoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'legacy_mongo_id', nullable: true })
  legacyMongoId?: string;

  @Column({ name: 'candidate_id', type: 'uuid' })
  candidateId: string;

  @ManyToOne(() => CandidateEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'candidate_id' })
  candidate?: CandidateEntity;

  @Column({ length: 255 })
  action: string;

  @Column({ name: 'old_value', type: 'text', nullable: true })
  oldValue?: string;

  @Column({ name: 'new_value', type: 'text', nullable: true })
  newValue?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string;

  @Column({ name: 'deleted_by', type: 'uuid', nullable: true })
  deletedBy?: string;
}
