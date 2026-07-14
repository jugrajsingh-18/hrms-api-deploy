import { CandidateHistoryResponseDto } from '../dto/candidate-history-response.dto';
import { CandidateHistoryEntity } from '../infrastructure/entities/candidate-history.entity';

export class CandidateHistoryMapper {
  static toResponse(entity: CandidateHistoryEntity): CandidateHistoryResponseDto {
    return {
      id: entity.id,
      candidateId: entity.candidateId,
      action: entity.action,
      oldValue: entity.oldValue,
      newValue: entity.newValue,
      createdBy: entity.createdBy,
      createdAt: entity.createdAt,
      updatedBy: entity.updatedBy,
      updatedAt: entity.updatedAt,
      deletedBy: entity.deletedBy,
      deletedAt: entity.deletedAt,
    };
  }
}
