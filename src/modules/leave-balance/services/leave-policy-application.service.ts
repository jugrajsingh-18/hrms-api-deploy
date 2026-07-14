import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { handleModuleError } from '../../../common/utils/handle-module-error.util';
import { AuditAction } from '../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../audit-log/services/audit-log.service';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { ApplyLeavePolicyDto } from '../../leave-policy/dto/apply-leave-policy.dto';
import {
  ApplyLeavePolicyResponseDto,
  ApplyLeavePolicySkippedEmployeeDto,
} from '../../leave-policy/dto/apply-leave-policy-response.dto';
import { LeaveBalanceRepository } from '../infrastructure/repositories/leave-balance.repository';
import { assertPolicyCoversYear } from '../utils/policy-year.util';
import { LeaveAllocationEngineService } from './leave-allocation-engine.service';

@Injectable()
export class LeavePolicyApplicationService {
  private readonly logger = new Logger(LeavePolicyApplicationService.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly leaveBalanceRepository: LeaveBalanceRepository,
    private readonly auditLogService: AuditLogService,
    private readonly leaveAllocationEngine: LeaveAllocationEngineService,
  ) {}

  async applyToEmployees(
    leavePolicyId: string,
    dto: ApplyLeavePolicyDto,
    actor?: AuditActor,
  ): Promise<ApplyLeavePolicyResponseDto> {
    try {
      const actorId = actor?.id ?? 'system';
      const year = dto.year ?? new Date().getFullYear();

      this.logger.log(
        `Applying leave policy id="${leavePolicyId}" year=${year} actorId="${actorId}"`,
      );

      const policy =
        await this.leavePolicyRepository.findWithLeaveTypeById(leavePolicyId);

      if (!policy || policy.deletedAt) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_NOT_FOUND,
          'Leave policy not found',
          {
            leavePolicyId,
          },
        );
      }

      if (
        !assertPolicyCoversYear(policy.effectiveFrom, policy.effectiveTo, year)
      ) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_POLICY_OUTSIDE_YEAR,
          'Leave policy effective period does not cover the allocation year',
          {
            effectiveFrom: policy.effectiveFrom,
            effectiveTo: policy.effectiveTo,
            year,
          },
        );
      }

      const balances =
        await this.leaveBalanceRepository.findAllByPolicyIdAndYearWithUser(
          leavePolicyId,
          year,
        );

      const skippedEmployees: ApplyLeavePolicySkippedEmployeeDto[] = [];
      let updated = 0;
      const periodStart = `${year}-01-01`;
      const periodEnd = `${year}-12-31`;

      await this.dataSource.transaction(async (manager) => {
        for (const balance of balances) {
          const user = balance.user;
          if (!user) {
            skippedEmployees.push({
              userId: balance.userId,
              leaveBalanceId: balance.id,
              reason: 'Employee record not found',
            });
            continue;
          }

          const priorBalance =
            await this.leaveBalanceRepository.findByUserPolicyYear(
              balance.userId,
              leavePolicyId,
              year - 1,
              manager,
            );

          const computed = await this.leaveAllocationEngine.computeAllocation({
            policy,
            user,
            yearLabel: year,
            periodStart,
            periodEnd,
            priorBalance,
            manager,
          });

          if (computed.skipReason === 'ineligible') {
            skippedEmployees.push({
              userId: balance.userId,
              leaveBalanceId: balance.id,
              reason: 'Employee does not satisfy leave eligibility rules',
            });
            continue;
          }

          if (computed.skipReason === 'benefit_not_eligible') {
            skippedEmployees.push({
              userId: balance.userId,
              leaveBalanceId: balance.id,
              reason:
                'Employee has not completed the minimum service period required for leave benefits',
            });
            continue;
          }

          if (computed.skipReason === 'no_matching_slab') {
            skippedEmployees.push({
              userId: balance.userId,
              leaveBalanceId: balance.id,
              reason: 'No matching leave quota slab for employee experience',
            });
            continue;
          }

          const { allocatedDays, carryForwardDays } = computed;
          const usedDays = Number(balance.usedDays);
          const totalAvailable = allocatedDays + carryForwardDays;

          if (usedDays > totalAvailable) {
            throwAppError(
              ErrorCode.LEAVE_POLICY_APPLY_INCOMPATIBLE_BALANCE,
              'Recalculated balance would be lower than used leave days',
              {
                leavePolicyId,
                userId: balance.userId,
                leaveBalanceId: balance.id,
                usedDays,
                allocatedDays,
                carryForwardDays,
              },
            );
          }

          await this.leaveBalanceRepository.updateAllocation(
            balance.id,
            {
              allocatedDays,
              carryForwardDays,
              updatedBy: actor?.id,
            },
            manager,
          );

          updated += 1;
        }
      });

      const response: ApplyLeavePolicyResponseDto = {
        leavePolicyId,
        year,
        totalAssigned: balances.length,
        updated,
        skipped: skippedEmployees.length,
        skippedEmployees,
        message: `Applied policy rules to ${updated} of ${balances.length} assigned employees for year ${year}.`,
      };

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_policy',
        entityId: leavePolicyId,
        action: AuditAction.UPDATE,
        after: response,
      });

      this.logger.log(
        `Leave policy applied id="${leavePolicyId}" year=${year} updated=${updated} skipped=${skippedEmployees.length} actorId="${actorId}"`,
      );

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Apply leave policy to employees');
    }
  }
}
