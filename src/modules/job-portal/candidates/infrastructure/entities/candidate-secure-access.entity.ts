import {
  Column,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

@Entity({ name: 'jp_candidate_secure_access' })
@Index('IDX_jp_candidate_secure_access_candidate_id', ['candidateId'])
@Index('IDX_jp_candidate_secure_access_user_id', ['userId'])
export class CandidateSecureAccessEntity {
  @PrimaryColumn({ name: 'candidate_id', type: 'uuid' })
  candidateId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'granted_at', type: 'timestamptz' })
  grantedAt: Date;

  @Column({ name: 'granted_by', type: 'uuid', nullable: true })
  grantedBy?: string;
}
