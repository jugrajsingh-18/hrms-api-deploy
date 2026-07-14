import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { calculateCarryForwardDays } from '../utils/allocation-calculator.util';
import { LeaveBalanceRepository } from '../infrastructure/repositories/leave-balance.repository';

@Injectable()
export class CarryForwardService {
  constructor(private readonly leaveBalanceRepository: LeaveBalanceRepository) {}

  calculateFromRemaining(
    priorRemainingDays: number | null | undefined,
    carryForwardMax: number,
  ): number {
    return calculateCarryForwardDays(priorRemainingDays, carryForwardMax);
  }

  async resolveCarryForwardDays(
    userId: string,
    leavePolicyId: string,
    priorYearLabel: number,
    carryForwardMax: number,
    manager?: EntityManager,
  ): Promise<number> {
    const priorBalance = await this.leaveBalanceRepository.findByUserPolicyYear(
      userId,
      leavePolicyId,
      priorYearLabel,
      manager,
    );

    const priorRemaining = priorBalance
      ? Number(priorBalance.remainingDays)
      : 0;

    return this.calculateFromRemaining(priorRemaining, carryForwardMax);
  }
}
