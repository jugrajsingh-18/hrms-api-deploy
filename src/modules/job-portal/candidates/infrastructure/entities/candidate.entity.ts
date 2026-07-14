import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  CandidateStatus,
  CandidateSubStatus,
} from '../../domain/candidate-status.enum';

@Entity({ name: 'jp_candidates' })
@Index('IDX_jp_candidates_deleted_at', ['deletedAt'])
@Index('IDX_jp_candidates_created_at', ['createdAt'])
@Index('IDX_jp_candidates_candidate_applied_for', ['candidateAppliedFor'])
@Index('IDX_jp_candidates_legacy_mongo_id_unique', ['legacyMongoId'], {
  unique: true,
  where: '"legacy_mongo_id" IS NOT NULL',
})
export class CandidateEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'legacy_mongo_id', nullable: true })
  legacyMongoId?: string;

  @Column({ length: 150 })
  name: string;

  @Column({ length: 255 })
  email: string;

  @Column({ length: 30 })
  contact: string;

  @Column({ name: 'candidate_applied_for', type: 'uuid', nullable: true })
  candidateAppliedFor?: string;

  @Column({ name: 'lead_source', length: 100, nullable: true })
  leadSource?: string;

  @Column({ length: 255 })
  experience: string;

  @Column({ name: 'file_path', type: 'text', nullable: true })
  filePath?: string;

  @Column({ name: 'current_job_location', length: 150, nullable: true })
  currentJobLocation?: string;

  @Column({
    name: 'notice_period',
    nullable: true,
    length: 255,
  })
  noticePeriod?: string;

  @Column({ name: 'current_organization', length: 255, nullable: true })
  currentOrganization?: string;

  @Column({
    name: 'current_ctc',
    nullable: true,
    length: 255,
  })
  currentCTC?: string;

  @Column({
    name: 'expected_ctc',
    nullable: true,
    length: 255,
  })
  expectedCTC?: string;

  @Column({ name: 'previous_position', length: 255, nullable: true })
  previousPosition?: string;

  @Column({ name: 'ref_name', length: 255, nullable: true })
  refName?: string;

  @Column({ length: 100, nullable: true })
  status?: CandidateStatus;

  @Column({ name: 'sub_status', length: 100, nullable: true })
  subStatus?: CandidateSubStatus;

  @Column({ name: 'additional_info', type: 'text', nullable: true })
  additionalInfo?: string;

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
