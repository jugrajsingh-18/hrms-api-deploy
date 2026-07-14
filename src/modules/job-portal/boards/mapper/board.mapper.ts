import { BoardDomain } from '../domain/board.domain';
import { BoardResponseDto } from '../dto/board-response.dto';
import { CreateBoardDto } from '../dto/create-board.dto';
import { UpdateBoardDto } from '../dto/update-board.dto';
import { BoardEntity } from '../infrastructure/entities/board.entity';
import type { BoardAssigneeListItem } from '../assignees/infrastructure/repositories/board-assignee.repository';

type BoardEntityWithAuditNames = BoardEntity & {
  createdByName?: string;
  updatedByName?: string;
  deletedByName?: string;
  assignees?: BoardAssigneeListItem[];
  boardtotalassigneecount?: number;
  boardsecureassigneetotalcount?: number;
};

export class BoardMapper {
  static fromDto(dto: CreateBoardDto): BoardDomain {
    return new BoardDomain({
      name: dto.name.trim(),
      isEnabled: dto.isEnabled,
      assignedCandidateCount: 0,
    });
  }

  static toDomain(entity: BoardEntityWithAuditNames): BoardDomain {
    return new BoardDomain({
      id: entity.id,
      name: entity.name,
      isEnabled: entity.isEnabled,
      assignedCandidateCount: entity.assignedCandidateCount,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt ?? null,
      createdBy: entity.createdBy,
      createdByName: entity.createdByName,
      updatedBy: entity.updatedBy,
      updatedByName: entity.updatedByName,
      deletedBy: entity.deletedBy,
      deletedByName: entity.deletedByName,
      assignees: entity.assignees ?? [],
      boardtotalassigneecount: entity.boardtotalassigneecount ?? 0,
      boardsecureassigneetotalcount:
        entity.boardsecureassigneetotalcount ?? 0,
    });
  }

  static toEntity(domain: BoardDomain): BoardEntity {
    const entity = new BoardEntity();
    entity.id = domain.id ?? entity.id;
    entity.name = domain.name;
    entity.isEnabled = domain.isEnabled;
    entity.assignedCandidateCount = domain.assignedCandidateCount;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    entity.deletedBy = domain.deletedBy;
    return entity;
  }

  static toUpdateEntity(
    dto: UpdateBoardDto,
    updatedBy?: string,
  ): Partial<BoardEntity> {
    const entity: Partial<BoardEntity> = {};

    if (dto.name !== undefined) entity.name = dto.name.trim();
    if (dto.isEnabled !== undefined) entity.isEnabled = dto.isEnabled;
    if (updatedBy !== undefined) entity.updatedBy = updatedBy;

    return entity;
  }

  static toResponse(domain: BoardDomain): BoardResponseDto {
    const response: BoardResponseDto = {
      id: domain.id ?? '',
      name: domain.name,
      isEnabled: domain.isEnabled,
      assignedCandidateCount: domain.assignedCandidateCount,
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt ?? new Date(),
      deletedAt: domain.deletedAt ?? null,
      createdBy: domain.createdBy,
      updatedBy: domain.updatedBy,
      deletedBy: domain.deletedBy,
      assignees: domain.assignees,
      boardtotalassigneecount: domain.boardtotalassigneecount,
      boardsecureassigneetotalcount: domain.boardsecureassigneetotalcount,
    };

    if (domain.createdBy) response.createdByName = domain.createdByName;
    if (domain.updatedBy) response.updatedByName = domain.updatedByName;
    if (domain.deletedBy) response.deletedByName = domain.deletedByName;

    return response;
  }
}
