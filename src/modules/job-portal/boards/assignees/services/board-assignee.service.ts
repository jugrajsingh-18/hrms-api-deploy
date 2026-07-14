import { Injectable, Logger } from '@nestjs/common';
import { throwAppError } from '../../../../../common/errors/app-error';
import { ErrorCode } from '../../../../../common/errors/error-code.enum';
import { AuditAction } from '../../../../audit-log/domain/audit-log.domain';
import { AuditLogService } from '../../../../audit-log/services/audit-log.service';
import { AuthenticatedUser } from '../../../../auth/strategies/jwt.strategy';
import { JobPortalNotificationEventType } from '../../../../notification/domain/job-portal-notification-event-type.enum';
import { NotificationEventService } from '../../../../notification/services/notification-event.service';
import { UserRepository } from '../../../../user/infrastructure/repositories/user.repository';
import { BoardDomain } from '../../domain/board.domain';
import { BoardRepository } from '../../infrastructure/repositories/board.repository';
import { BoardMapper } from '../../mapper/board.mapper';
import { BoardAssigneeDomain } from '../domain/board-assignee.domain';
import { BoardAssigneeQueryDto } from '../dto/board-assignee-query.dto';
import { AssignBoardAssigneesDto } from '../dto/assign-board-assignees.dto';
import {
  BoardAssigneeListResponseDto,
  AssignBoardAssigneesDataDto,
  BoardAssigneeResponseDto,
} from '../dto/board-assignee-response.dto';
import { UpdateBoardAssigneeDto } from '../dto/update-board-assignee.dto';
import { BoardAssigneeRepository } from '../infrastructure/repositories/board-assignee.repository';
import { BoardAssigneeMapper } from '../mapper/board-assignee.mapper';

@Injectable()
export class BoardAssigneeService {
  private readonly logger = new Logger(BoardAssigneeService.name);

  constructor(
    private readonly boardRepository: BoardRepository,
    private readonly userRepository: UserRepository,
    private readonly boardAssigneeRepository: BoardAssigneeRepository,
    private readonly auditLogService: AuditLogService,
    private readonly notificationEventService: NotificationEventService,
  ) {}

  async assign(
    boardId: string,
    dto: AssignBoardAssigneesDto,
    actor: AuthenticatedUser,
  ): Promise<AssignBoardAssigneesDataDto> {
    const board = await this.findAssignableBoardOrThrow(boardId);
    const uniqueUserIds = [...new Set(dto.assignees.map(({ userId }) => userId))];

    await this.ensureUsersExist(uniqueUserIds);

    const existingUserIds =
      await this.boardAssigneeRepository.findExistingUserIds(
        boardId,
        uniqueUserIds,
      );
    const seenUserIds = new Set<string>();
    const domainsToAssign: BoardAssigneeDomain[] = [];
    const skipped: AssignBoardAssigneesDataDto['skipped'] = [];
    const assignedAt = new Date();

    for (const assignee of dto.assignees) {
      if (seenUserIds.has(assignee.userId)) {
        skipped.push({
          userId: assignee.userId,
          reason: 'Duplicate user in request',
        });
        continue;
      }

      seenUserIds.add(assignee.userId);

      if (existingUserIds.has(assignee.userId)) {
        skipped.push({
          userId: assignee.userId,
          reason: 'Assignment already exists for this board and user',
        });
        continue;
      }

      domainsToAssign.push(
        new BoardAssigneeDomain({
          boardId,
          userId: assignee.userId,
          hasSecureAccess: assignee.hasSecureAccess,
          assignedAt,
          assignedBy: actor.id,
        }),
      );
    }

    const savedAssignees =
      await this.boardAssigneeRepository.insertManyTransactionally(
        domainsToAssign.map(BoardAssigneeMapper.toEntity),
      );

    const response: AssignBoardAssigneesDataDto = {
      assigned: savedAssignees.map((entity) =>
        BoardAssigneeMapper.toResponse(BoardAssigneeMapper.toDomain(entity)),
      ),
    };

    if (skipped.length > 0) {
      response.skipped = skipped;
    }

    if (savedAssignees.length > 0) {
      await this.enqueueNotificationEventSafely(
        JobPortalNotificationEventType.BOARD_ASSIGNEE_ADDED,
        {
          boardId,
          boardName: board.name,
          addedUserIds: savedAssignees.map((assignee) => assignee.userId),
          addedBy: actor.id,
          linkUrl: `/job-portal/boards/${boardId}`,
        },
        actor.id,
      );
    }

    return response;
  }

  async findAll(
    boardId: string,
    query: BoardAssigneeQueryDto,
    actor: AuthenticatedUser,
  ): Promise<BoardAssigneeListResponseDto> {
    await this.findAssignableBoardOrThrow(boardId);

    const { items, total, summary } =
      await this.boardAssigneeRepository.findAllByBoardId(boardId, query);
    const response = {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
      ...summary,
    };

    this.logger.log({
      message: 'Board assignees listed',
      boardId,
      actorUserId: actor.id,
      total,
      page: query.page,
      limit: query.limit,
      search: query.search,
      hasSecureAccess: query.hasSecureAccess,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return response;
  }

  async updateSecureAccess(
    boardId: string,
    userId: string,
    dto: UpdateBoardAssigneeDto,
    actor: AuthenticatedUser,
  ): Promise<BoardAssigneeResponseDto> {
    await this.findAssignableBoardOrThrow(boardId);
    await this.ensureUsersExist([userId]);

    const existingAssignee =
      await this.boardAssigneeRepository.findByBoardAndUser(boardId, userId);

    if (!existingAssignee) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_ASSIGNEE_NOT_FOUND,
        'Board assignee assignment not found',
        { boardId, userId },
      );
    }

    const updatedAssignee =
      await this.boardAssigneeRepository.updateSecureAccess(
        boardId,
        userId,
        dto.hasSecureAccess,
      );

    if (!updatedAssignee) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_ASSIGNEE_NOT_FOUND,
        'Board assignee assignment not found',
        { boardId, userId },
      );
    }

    const response = BoardAssigneeMapper.toResponse(
      BoardAssigneeMapper.toDomain(updatedAssignee),
    );

    this.logger.log({
      message: 'Board assignee secure access updated',
      boardId,
      userId,
      actorUserId: actor.id,
      previousHasSecureAccess: existingAssignee.hasSecureAccess,
      hasSecureAccess: response.hasSecureAccess,
    });

    await this.auditLogService.recordChange({
      actor,
      module: 'job_portal',
      entityType: 'board_assignee',
      entityId: boardId,
      action: AuditAction.UPDATE,
      before: {
        boardId,
        userId,
        hasSecureAccess: existingAssignee.hasSecureAccess,
      },
      after: {
        boardId,
        userId,
        hasSecureAccess: response.hasSecureAccess,
      },
    });

    return response;
  }

  async remove(
    boardId: string,
    userId: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.findAssignableBoardOrThrow(boardId);
    await this.ensureUsersExist([userId]);

    const existingAssignee =
      await this.boardAssigneeRepository.findByBoardAndUser(boardId, userId);

    if (!existingAssignee) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_ASSIGNEE_NOT_FOUND,
        'Board assignee assignment not found',
        { boardId, userId },
      );
    }

    await this.ensureNotRemovingLastRequiredBoardAdministrator(
      boardId,
      existingAssignee.hasSecureAccess,
    );

    await this.boardAssigneeRepository.deleteByBoardAndUser(boardId, userId);

    this.logger.log({
      message: 'Board assignee removed',
      boardId,
      userId,
      actorUserId: actor.id,
      hadSecureAccess: existingAssignee.hasSecureAccess,
    });

    await this.auditLogService.recordChange({
      actor,
      module: 'job_portal',
      entityType: 'board_assignee',
      entityId: boardId,
      action: AuditAction.DELETE,
      before: {
        boardId,
        userId,
        hasSecureAccess: existingAssignee.hasSecureAccess,
        assignedAt: existingAssignee.assignedAt,
        assignedBy: existingAssignee.assignedBy,
      },
    });
  }

  private async findAssignableBoardOrThrow(
    boardId: string,
  ): Promise<BoardDomain> {
    const board = await this.boardRepository.findById(boardId);
    if (!board) {
      throwAppError(ErrorCode.JOB_PORTAL_BOARD_NOT_FOUND, 'Board not found', {
        boardId,
      });
    }

    if (!board.isEnabled) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_DISABLED,
        'Disabled boards cannot receive assignees',
        { boardId },
      );
    }

    return BoardMapper.toDomain(board);
  }

  private async ensureNotRemovingLastRequiredBoardAdministrator(
    boardId: string,
    hasSecureAccess: boolean,
  ): Promise<void> {
    if (!hasSecureAccess) {
      return;
    }

    const secureAccessAssigneeCount =
      await this.boardAssigneeRepository.countSecureAccessAssignees(boardId);

    if (secureAccessAssigneeCount <= 1) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_ASSIGNEE_REQUIRED_ADMIN,
        'At least one secure-access board assignee is required',
        { boardId },
      );
    }
  }

  private async ensureUsersExist(userIds: string[]): Promise<void> {
    const users = await this.userRepository.findActiveByIds(userIds);
    const foundUserIds = new Set(users.map((user) => user.id));
    const missingUserIds = userIds.filter((userId) => !foundUserIds.has(userId));

    if (missingUserIds.length > 0) {
      throwAppError(
        ErrorCode.JOB_PORTAL_BOARD_ASSIGNEE_USER_INVALID,
        'One or more assignee users do not exist or are deleted',
        { userIds: missingUserIds },
      );
    }
  }

  private async enqueueNotificationEventSafely(
    type: JobPortalNotificationEventType,
    data: Record<string, unknown>,
    actorId: string,
  ): Promise<void> {
    try {
      await this.notificationEventService.enqueueJobPortalEvent(
        type,
        data as never,
        actorId,
      );
    } catch (error) {
      this.logger.error(
        {
          message: 'Failed to enqueue notification event',
          type,
          actorUserId: actorId,
          error:
            error instanceof Error
              ? { message: error.message, stack: error.stack }
              : error,
        } as never,
      );
    }
  }
}
