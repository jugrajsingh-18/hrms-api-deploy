import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { LeavePolicyEntity } from '../../leave-policy/infrastructure/entities/leave-policy.entity';
import { UserEntity } from '../../user/infrastructure/entities/user.entity';
import { LeaveBalanceEntity } from '../infrastructure/entities/leave-balance.entity';
import { findMatchingSlab } from '../utils/allocation-calculator.util';
import { EligibilityEvaluator } from '../utils/eligibility-evaluator.util';
import { calculateExperienceMonths, meetsBenefitMinServiceMonths } from '../utils/experience-calculator.util';
import { calculateProratedQuotaForPeriod } from '../utils/proration-calculator.util';
import { CarryForwardService } from './carry-forward.service';

export type AllocationSkipReason =
  | 'ineligible'
  | 'benefit_not_eligible'
  | 'no_matching_slab';

export type ComputedAllocation = {
  allocatedDays: number;
  carryForwardDays: number;
  skipReason?: AllocationSkipReason;
};

export type ComputeAllocationInput = {
  policy: LeavePolicyEntity;
  user: UserEntity;
  yearLabel: number;
  periodStart: string;
  periodEnd: string;
  priorBalance?: LeaveBalanceEntity | null;
  manager?: EntityManager;
};

@Injectable()
export class LeaveAllocationEngineService {
  constructor(private readonly carryForwardService: CarryForwardService) {}

  async computeAllocation(
    input: ComputeAllocationInput,
  ): Promise<ComputedAllocation> {
    const { policy, user, yearLabel, periodStart, periodEnd, priorBalance, manager } =
      input;

    if (!EligibilityEvaluator.evaluate(policy.leaveEligibilityRules, user)) {
      return {
        allocatedDays: 0,
        carryForwardDays: 0,
        skipReason: 'ineligible',
      };
    }

    const periodEndDate = new Date(`${periodEnd}T00:00:00`);

    if (
      !meetsBenefitMinServiceMonths(
        policy.benefitMinServiceMonths,
        user,
        periodEndDate,
      )
    ) {
      return {
        allocatedDays: 0,
        carryForwardDays: 0,
        skipReason: 'benefit_not_eligible',
      };
    }

    const experienceMonths = calculateExperienceMonths(user, periodEndDate);
    const slab = findMatchingSlab(policy.leavePolicyRules, experienceMonths);

    if (!slab) {
      return {
        allocatedDays: 0,
        carryForwardDays: 0,
        skipReason: 'no_matching_slab',
      };
    }

    let carryForwardDays: number;
    if (priorBalance !== undefined) {
      carryForwardDays = this.carryForwardService.calculateFromRemaining(
        priorBalance ? Number(priorBalance.remainingDays) : 0,
        slab.carry_forward_max,
      );
    } else {
      carryForwardDays = await this.carryForwardService.resolveCarryForwardDays(
        user.id,
        policy.id,
        yearLabel - 1,
        slab.carry_forward_max,
        manager,
      );
    }

    const allocatedDays = policy.disableQuotaProration
      ? slab.annual_quota
      : calculateProratedQuotaForPeriod(
          slab.annual_quota,
          periodStart,
          periodEnd,
          user.joiningDate,
        );

    return { allocatedDays, carryForwardDays };
  }
}
