import {
  Column,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

@Entity({ name: 'jp_candidate_assignments' })
@Index('IDX_jp_candidate_assignments_candidate_id', ['candidateId'])
@Index('IDX_jp_candidate_assignments_user_id', ['userId'])
@Index('IDX_jp_candidate_assignments_board_id', ['boardId'])
export class CandidateAssignmentEntity {
  @PrimaryColumn({ name: 'candidate_id', type: 'uuid' })
  candidateId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @PrimaryColumn({ name: 'board_id', type: 'uuid' })
  boardId: string;

  @Column({ name: 'assigned_at', type: 'timestamptz' })
  assignedAt: Date;

  @Column({ name: 'assigned_by', type: 'uuid', nullable: true })
  assignedBy?: string;
}
