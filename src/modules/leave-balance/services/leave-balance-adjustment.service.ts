import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { AuditActor } from '../../audit-log/services/audit-log.service';
import { AdjustLeaveBalanceDto } from '../dto/adjust-leave-balance.dto';
import { AdjustLeaveBalanceResponseDto } from '../dto/adjust-leave-balance-response.dto';
import { LeaveBalanceRepository } from '../infrastructure/repositories/leave-balance.repository';
import { LeaveBalanceMapper } from '../mapper/leave-balance.mapper';
import {
  computeRemainingDays,
  roundLeaveDays,
} from '../utils/balance-adjustment.util';

@Injectable()
export class LeaveBalanceAdjustmentService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly leaveBalanceRepository: LeaveBalanceRepository,
  ) {}

  async adjust(
    id: string,
    dto: AdjustLeaveBalanceDto,
    actor: AuditActor,
  ): Promise<AdjustLeaveBalanceResponseDto> {
    const allocatedDays = roundLeaveDays(dto.allocatedDays);
    const carryForwardDays = roundLeaveDays(dto.carryForwardDays);
    const usedDays = roundLeaveDays(dto.usedDays);

    return this.dataSource.transaction(async (manager) => {
      const locked = await this.leaveBalanceRepository.findByIdForUpdate(
        id,
        manager,
      );

      if (!locked) {
        throwAppError(ErrorCode.LEAVE_BALANCE_NOT_FOUND, 'Leave balance not found', {
          id,
        });
      }

      const previousRemainingDays = roundLeaveDays(Number(locked.remainingDays));
      const newRemainingDays = computeRemainingDays({
        allocatedDays,
        carryForwardDays,
        usedDays,
      });

      if (newRemainingDays < 0) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_NEGATIVE_REMAINING,
          'Adjustment would result in a negative remaining balance',
          { remainingDays: newRemainingDays },
        );
      }

      await this.leaveBalanceRepository.updateAdjustment(
        id,
        {
          allocatedDays,
          carryForwardDays,
          usedDays,
          updatedBy: actor.id,
        },
        manager,
      );

      const withRelations =
        await this.leaveBalanceRepository.findByIdWithRelations(id, manager);

      if (!withRelations) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_NOT_FOUND,
          'Leave balance not found after adjustment',
          { id },
        );
      }

      const balance = LeaveBalanceMapper.toResponse(
        LeaveBalanceMapper.toDomain(withRelations),
      );

      return {
        balance,
        previousRemainingDays,
        newRemainingDays: balance.remainingDays,
      };
    });
  }
}
