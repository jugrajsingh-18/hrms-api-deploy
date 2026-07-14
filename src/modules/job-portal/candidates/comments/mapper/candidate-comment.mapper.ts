import { CandidateCommentResponseDto } from '../dto/candidate-comment-response.dto';
import { CandidateCommentEntity } from '../infrastructure/entities/candidate-comment.entity';

export class CandidateCommentMapper {
  static toResponse(entity: CandidateCommentEntity): CandidateCommentResponseDto {
    return {
      id: entity.id,
      candidateId: entity.candidateId,
      comment: entity.comment,
      createdBy: entity.createdBy,
      createdAt: entity.createdAt,
      updatedBy: entity.updatedBy,
      updatedAt: entity.updatedAt,
    };
  }
}
