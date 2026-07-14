import { BoardAssigneeDomain } from '../domain/board-assignee.domain';
import { BoardAssigneeResponseDto } from '../dto/board-assignee-response.dto';
import { BoardAssigneeEntity } from '../infrastructure/entities/board-assignee.entity';

export class BoardAssigneeMapper {
  static toEntity(domain: BoardAssigneeDomain): BoardAssigneeEntity {
    const entity = new BoardAssigneeEntity();
    entity.boardId = domain.boardId;
    entity.userId = domain.userId;
    entity.hasSecureAccess = domain.hasSecureAccess;
    entity.assignedAt = domain.assignedAt;
    entity.assignedBy = domain.assignedBy;
    return entity;
  }

  static toDomain(entity: BoardAssigneeEntity): BoardAssigneeDomain {
    return new BoardAssigneeDomain({
      boardId: entity.boardId,
      userId: entity.userId,
      hasSecureAccess: entity.hasSecureAccess,
      assignedAt: entity.assignedAt,
      assignedBy: entity.assignedBy,
    });
  }

  static toResponse(domain: BoardAssigneeDomain): BoardAssigneeResponseDto {
    return {
      boardId: domain.boardId,
      userId: domain.userId,
      hasSecureAccess: domain.hasSecureAccess,
      assignedAt: domain.assignedAt,
      assignedBy: domain.assignedBy,
    };
  }
}
