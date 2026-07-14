import { Injectable, Logger } from '@nestjs/common';
import { AuditAction } from '../../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../../audit-log/services/audit-log.service';
import { BoardQueryDto } from '../dto/board-query.dto';
import {
  BoardListResponseDto,
  BoardResponseDto,
} from '../dto/board-response.dto';
import { CreateBoardDto } from '../dto/create-board.dto';
import { UpdateBoardDto } from '../dto/update-board.dto';
import { BoardRepository } from '../infrastructure/repositories/board.repository';
import { BoardMapper } from '../mapper/board.mapper';
import { ErrorCode } from 'src/common/errors/error-code.enum';
import { throwAppError } from 'src/common/errors/app-error';
import { BoardDomain } from '../domain/board.domain';

const PROTECTED_DEFAULT_BOARD_NAMES = new Set([
  'applied',
  'interview',
  'offer',
  'hired',
]);

@Injectable()
export class BoardService {
  private readonly logger = new Logger(BoardService.name);

  constructor(
    private readonly boardRepository: BoardRepository,
    private readonly auditLogService: AuditLogService,
  ) {}

  async create(
    createBoardDto: CreateBoardDto,
    actor: AuditActor,
  ): Promise<BoardResponseDto> {
    const board = BoardMapper.fromDto(createBoardDto);
    board.createdBy = actor.id;

    await this.ensureNameIsAvailable(board.name);

    const savedBoard = await this.boardRepository.create(
      BoardMapper.toEntity(board),
    );
    const response = BoardMapper.toResponse(BoardMapper.toDomain(savedBoard));

    this.logger.log({
      message: 'Recruitment board created',
      boardId: response.id,
      actorUserId: actor.id,
      isEnabled: response.isEnabled,
    });

    await this.auditLogService.recordChange({
      actor,
      module: 'job_portal',
      entityType: 'board',
      entityId: response.id,
      action: AuditAction.CREATE,
      after: response,
    });

    return response;
  }

  async findAll(
    query: BoardQueryDto,
    actor: AuditActor,
  ): Promise<Omit<BoardListResponseDto, 'message'>> {
    const { entities, total, summary } = await this.boardRepository.findAll(
      query,
      actor.id,
    );
    const response = {
      items: entities.map((entity) =>
        BoardMapper.toResponse(BoardMapper.toDomain(entity)),
      ),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
      ...summary,
    };

    this.logger.log({
      message: 'Recruitment boards listed',
      actorUserId: actor.id,
      total,
      page: query.page,
      limit: query.limit,
      hasSecureAccess: query.hasSecureAccess,
    });

    return response;
  }

  async findById(id: string, actor: AuditActor): Promise<BoardResponseDto> {
    const board = await this.findDomainByIdOrThrow(id);
    const response = BoardMapper.toResponse(board);

    this.logger.log({
      message: 'Recruitment board viewed',
      boardId: response.id,
      actorUserId: actor.id,
      isEnabled: response.isEnabled,
    });

    return response;
  }

  async update(
    id: string,
    updateBoardDto: UpdateBoardDto,
    actor: AuditActor,
  ): Promise<BoardResponseDto> {
    if (
      updateBoardDto.name === undefined &&
      updateBoardDto.isEnabled === undefined
    ) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_UPDATE_EMPTY,
        'At least one board field must be provided',
        { fields: ['name', 'isEnabled'] },
      );
    }

    const existingBoard = await this.findDomainByIdOrThrow(id);
    if (updateBoardDto.name) {
      await this.ensureNameIsAvailable(updateBoardDto.name, id);
    }
    const updateEntity = BoardMapper.toUpdateEntity(updateBoardDto, actor.id);
    await this.boardRepository.update(id, updateEntity);
    const updatedBoard = await this.findDomainByIdOrThrow(id);
    const response = BoardMapper.toResponse(updatedBoard);

    this.logger.log({
      message: 'Recruitment board updated',
      boardId: response.id,
      actorUserId: actor.id,
      isEnabled: response.isEnabled,
    });

    await this.auditLogService.recordChange({
      actor,
      module: 'job_portal',
      entityType: 'board',
      entityId: response.id,
      action: AuditAction.UPDATE,
      before: BoardMapper.toResponse(existingBoard),
      after: response,
    });

    return response;
  }

  async delete(id: string, actor: AuditActor): Promise<void> {
    const existingBoard = await this.findDomainByIdOrThrow(id);

    if (existingBoard.assignedCandidateCount > 0) {
      throwAppError( 
        ErrorCode.JOB_PORTAL_BOARD_HAS_ASSIGNED_CANDIDATES,
        'Board cannot be deleted while candidates are assigned',
        {
          boardId: id,
          assignedCandidateCount: existingBoard.assignedCandidateCount,
        },
      );
    }

    if (this.isProtectedDefaultBoard(existingBoard.name)) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_PROTECTED_DEFAULT,
        'Protected default boards cannot be deleted',
        { boardId: id, name: existingBoard.name },
      );
    }

    await this.boardRepository.softDelete(id, actor.id);

    this.logger.log({
      message: 'Recruitment board deleted',
      boardId: id,
      actorUserId: actor.id,
    });

    await this.auditLogService.recordChange({
      actor,
      module: 'job_portal',
      entityType: 'board',
      entityId: id,
      action: AuditAction.DELETE,
      before: BoardMapper.toResponse(existingBoard),
    });
  }


  private async findDomainByIdOrThrow(id: string): Promise<BoardDomain> {
    const entity = await this.boardRepository.findById(id);
    if (!entity) {
      throwAppError(ErrorCode.JOB_PORTAL_BOARD_NOT_FOUND, 'Board not found', {
        boardId: id,
      });
    }

    return BoardMapper.toDomain(entity);
  }

  private async ensureNameIsAvailable(
    name: string,
    currentBoardId?: string,
  ): Promise<void> {
    const existingBoard = await this.boardRepository.findByName(
      name,
      currentBoardId,
    );
    if (existingBoard) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_NAME_ALREADY_EXISTS,
        'An active board with this name already exists',
        { name },
      );
    }
  }

  private isProtectedDefaultBoard(name: string): boolean {
    return PROTECTED_DEFAULT_BOARD_NAMES.has(name.trim().toLowerCase());
  }
}
