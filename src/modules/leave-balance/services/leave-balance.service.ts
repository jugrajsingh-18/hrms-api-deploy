import { Injectable, Logger } from '@nestjs/common';
import {
  buildPaginatedResult,
  PaginatedResult,
} from '../../../common/dto/paginated-response.dto';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { handleModuleError } from '../../../common/utils/handle-module-error.util';
import { AuditAction } from '../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../audit-log/services/audit-log.service';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { AllocateLeaveBalanceDto } from '../dto/allocate-leave-balance.dto';
import { AllocateUserLeaveBalancesDto } from '../dto/allocate-user-leave-balances.dto';
import { AllocateUserLeaveBalancesResponseDto } from '../dto/allocate-user-leave-balances-response.dto';
import { AdjustLeaveBalanceDto } from '../dto/adjust-leave-balance.dto';
import { AdjustLeaveBalanceResponseDto } from '../dto/adjust-leave-balance-response.dto';
import { EmployeeBalanceSummaryResponseDto } from '../dto/employee-balance-summary-response.dto';
import { LeaveBalanceResponseDto } from '../dto/leave-balance-response.dto';
import { ListLeaveBalancesQueryDto } from '../dto/list-leave-balances-query.dto';
import { LeaveBalanceRepository } from '../infrastructure/repositories/leave-balance.repository';
import { LeaveBalanceMapper } from '../mapper/leave-balance.mapper';
import { LeaveBalanceAccessService } from './leave-balance-access.service';
import { LeaveBalanceAdjustmentService } from './leave-balance-adjustment.service';
import { LeaveBalanceAllocationService } from './leave-balance-allocation.service';

@Injectable()
export class LeaveBalanceService {
  private readonly logger = new Logger(LeaveBalanceService.name);

  constructor(
    private readonly leaveBalanceRepository: LeaveBalanceRepository,
    private readonly leaveBalanceAccessService: LeaveBalanceAccessService,
    private readonly leaveBalanceAllocationService: LeaveBalanceAllocationService,
    private readonly leaveBalanceAdjustmentService: LeaveBalanceAdjustmentService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async allocate(
    dto: AllocateLeaveBalanceDto,
    actor: AuthenticatedUser,
  ): Promise<LeaveBalanceResponseDto> {
    try {
      await this.leaveBalanceAccessService.assertCanAllocate(actor);
      this.logger.log(
        `Allocating leave balance userId="${dto.userId}" leavePolicyId="${dto.leavePolicyId}" year=${dto.year} actorId="${actor.id}"`,
      );

      const response = await this.leaveBalanceAllocationService.allocate(
        dto,
        actor,
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_balance',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: {
          ...response,
          ...(dto.reason ? { allocationReason: dto.reason } : {}),
        },
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Allocate leave balance');
    }
  }

  async allocateAllForUser(
    userId: string,
    dto: AllocateUserLeaveBalancesDto,
    actor: AuthenticatedUser,
  ): Promise<AllocateUserLeaveBalancesResponseDto> {
    try {
      await this.leaveBalanceAccessService.assertCanAllocate(actor);
      this.logger.log(
        `Allocating all leave balances userId="${userId}" year=${dto.year} actorId="${actor.id}"`,
      );

      const response =
        await this.leaveBalanceAllocationService.allocateAllForUser(
          userId,
          dto,
          actor,
        );

      for (const balance of response.created) {
        await this.auditLogService.recordChange({
          actor,
          module: 'leave_management',
          entityType: 'leave_balance',
          entityId: balance.id,
          action: AuditAction.CREATE,
          after: balance,
        });
      }

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Allocate user leave balances');
    }
  }

  async adjust(
    id: string,
    dto: AdjustLeaveBalanceDto,
    actor: AuthenticatedUser,
  ): Promise<AdjustLeaveBalanceResponseDto> {
    try {
      await this.leaveBalanceAccessService.assertCanAdjust(actor);

      const existing = await this.leaveBalanceRepository.findByIdWithRelations(id);
      if (!existing) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_NOT_FOUND,
          'Leave balance not found',
          { id },
        );
      }

      await this.leaveBalanceAccessService.assertCanAccessUser(
        actor,
        existing.userId,
      );

      this.logger.log(
        `Adjusting leave balance id="${id}" allocated=${dto.allocatedDays} carryForward=${dto.carryForwardDays} used=${dto.usedDays} actorId="${actor.id}"`,
      );

      const before = LeaveBalanceMapper.toResponse(
        LeaveBalanceMapper.toDomain(existing),
      );

      const response = await this.leaveBalanceAdjustmentService.adjust(
        id,
        dto,
        actor,
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_balance',
        entityId: id,
        action: AuditAction.UPDATE,
        before,
        after: {
          ...response.balance,
          previousRemainingDays: response.previousRemainingDays,
          newRemainingDays: response.newRemainingDays,
        },
      });

      this.logger.log(
        `Leave balance adjusted id="${id}" previousRemaining=${response.previousRemainingDays} newRemaining=${response.newRemainingDays} actorId="${actor.id}"`,
      );

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Adjust leave balance');
    }
  }

  async findAll(
    query: ListLeaveBalancesQueryDto,
    actor: AuthenticatedUser,
  ): Promise<
    PaginatedResult<LeaveBalanceResponseDto | EmployeeBalanceSummaryResponseDto>
  > {
    try {
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      const scope =
        await this.leaveBalanceAccessService.resolveAccessScope(actor);

      const listOptions = {
        page,
        limit,
        search: query.search?.trim() || undefined,
        userId: query.userId,
        departmentId: query.departmentId,
        leaveTypeId: query.leaveTypeId,
        leavePolicyId: query.leavePolicyId,
        year: query.year,
        hasRemainingBalance: query.hasRemainingBalance,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
        accessibleUserIds: scope.accessibleUserIds,
      };

      if (query.groupBy === 'employee') {
        const { items, total } =
          await this.leaveBalanceRepository.findEmployeeSummariesPaginated(
            listOptions,
          );

        return buildPaginatedResult(
          items.map((item) =>
            LeaveBalanceMapper.toEmployeeSummaryResponse(item),
          ),
          total,
          page,
          limit,
        );
      }

      const { items, total } =
        await this.leaveBalanceRepository.findAllPaginated(listOptions);

      return buildPaginatedResult(
        items.map((entity) =>
          LeaveBalanceMapper.toResponse(LeaveBalanceMapper.toDomain(entity)),
        ),
        total,
        page,
        limit,
      );
    } catch (error) {
      handleModuleError(error, this.logger, 'List leave balances');
    }
  }

  async findById(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<LeaveBalanceResponseDto> {
    try {
      const entity =
        await this.leaveBalanceRepository.findByIdWithRelations(id);
      if (!entity) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_NOT_FOUND,
          'Leave balance not found',
          {
            id,
          },
        );
      }

      await this.leaveBalanceAccessService.assertCanAccessUser(
        actor,
        entity.userId,
      );

      return LeaveBalanceMapper.toResponse(LeaveBalanceMapper.toDomain(entity));
    } catch (error) {
      handleModuleError(error, this.logger, 'Get leave balance');
    }
  }

  async findByUserId(
    userId: string,
    year: number | undefined,
    actor: AuthenticatedUser,
  ): Promise<LeaveBalanceResponseDto[]> {
    try {
      await this.leaveBalanceAccessService.assertCanAccessUser(actor, userId);

      const items = await this.leaveBalanceRepository.findByUserIdWithRelations(
        userId,
        year,
      );

      return items.map((entity) =>
        LeaveBalanceMapper.toResponse(LeaveBalanceMapper.toDomain(entity)),
      );
    } catch (error) {
      handleModuleError(error, this.logger, 'Get user leave balances');
    }
  }
}
