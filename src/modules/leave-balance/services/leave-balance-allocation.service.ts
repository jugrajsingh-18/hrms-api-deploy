import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { AuditActor } from '../../audit-log/services/audit-log.service';
import { LeavePolicyEntity } from '../../leave-policy/infrastructure/entities/leave-policy.entity';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { UserEntity } from '../../user/infrastructure/entities/user.entity';
import { UserRepository } from '../../user/infrastructure/repositories/user.repository';
import { AllocateLeaveBalanceDto } from '../dto/allocate-leave-balance.dto';
import { AllocateUserLeaveBalancesDto } from '../dto/allocate-user-leave-balances.dto';
import {
  AllocateUserLeaveBalancesResponseDto,
  AllocateUserLeaveBalancesSkippedPolicyDto,
} from '../dto/allocate-user-leave-balances-response.dto';
import { LeaveBalanceDomain } from '../domain/leave-balance.domain';
import { LeaveBalanceEntity } from '../infrastructure/entities/leave-balance.entity';
import { LeaveBalanceRepository } from '../infrastructure/repositories/leave-balance.repository';
import { LeaveBalanceMapper } from '../mapper/leave-balance.mapper';
import { assertPolicyCoversYear } from '../utils/policy-year.util';
import { LeaveBalanceResponseDto } from '../dto/leave-balance-response.dto';
import { LeaveAllocationEngineService } from './leave-allocation-engine.service';

@Injectable()
export class LeaveBalanceAllocationService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly leaveBalanceRepository: LeaveBalanceRepository,
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly userRepository: UserRepository,
    private readonly leaveAllocationEngine: LeaveAllocationEngineService,
  ) {}

  async allocate(
    dto: AllocateLeaveBalanceDto,
    actor?: AuditActor,
  ): Promise<LeaveBalanceResponseDto> {
    if (dto.allocatedDays !== undefined && !dto.reason?.trim()) {
      throwAppError(
        ErrorCode.LEAVE_BALANCE_MANUAL_OVERRIDE_REASON_REQUIRED,
        'Reason is required when allocatedDays is provided',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity);
      const user = await userRepo.findOne({
        where: { id: dto.userId },
      });

      if (!user) {
        throwAppError(ErrorCode.USER_NOT_FOUND, 'User not found', {
          userId: dto.userId,
        });
      }

      const policy = await this.leavePolicyRepository.findWithLeaveTypeById(
        dto.leavePolicyId,
      );

      if (!policy || policy.deletedAt) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_NOT_FOUND,
          'Leave policy not found',
          {
            leavePolicyId: dto.leavePolicyId,
          },
        );
      }

      if (!policy.isActive) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_POLICY_INACTIVE,
          'Leave policy is inactive',
          { leavePolicyId: dto.leavePolicyId },
        );
      }

      if (
        !assertPolicyCoversYear(
          policy.effectiveFrom,
          policy.effectiveTo,
          dto.year,
        )
      ) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_POLICY_OUTSIDE_YEAR,
          'Leave policy effective period does not cover the allocation year',
          {
            effectiveFrom: policy.effectiveFrom,
            effectiveTo: policy.effectiveTo,
            year: dto.year,
          },
        );
      }

      const existing = await this.leaveBalanceRepository.findByUserPolicyYear(
        dto.userId,
        dto.leavePolicyId,
        dto.year,
        manager,
      );

      if (existing) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_ALREADY_EXISTS,
          'Leave balance already exists for this user, policy, and year',
          {
            userId: dto.userId,
            leavePolicyId: dto.leavePolicyId,
            year: dto.year,
          },
        );
      }

      const periodStart = `${dto.year}-01-01`;
      const periodEnd = `${dto.year}-12-31`;

      const priorBalance =
        await this.leaveBalanceRepository.findByUserPolicyYear(
          dto.userId,
          dto.leavePolicyId,
          dto.year - 1,
          manager,
        );

      const computed = await this.leaveAllocationEngine.computeAllocation({
        policy,
        user,
        yearLabel: dto.year,
        periodStart,
        periodEnd,
        priorBalance,
        manager,
      });

      if (computed.skipReason === 'ineligible') {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_INELIGIBLE,
          'Employee does not satisfy leave eligibility rules',
          { userId: dto.userId, leavePolicyId: dto.leavePolicyId },
        );
      }

      if (computed.skipReason === 'benefit_not_eligible') {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_BENEFIT_NOT_ELIGIBLE,
          'Employee has not completed the minimum service period required for leave benefits',
          { userId: dto.userId, leavePolicyId: dto.leavePolicyId },
        );
      }

      if (computed.skipReason === 'no_matching_slab') {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_NO_MATCHING_SLAB,
          'No matching leave quota slab for employee experience',
        );
      }

      const calculatedAllocatedDays =
        dto.allocatedDays ?? computed.allocatedDays;

      const domain = LeaveBalanceMapper.fromAllocateDto(
        dto,
        calculatedAllocatedDays,
        computed.carryForwardDays,
        actor?.id,
      );

      const entity = LeaveBalanceMapper.toEntity(domain);
      const saved = await this.leaveBalanceRepository.create(entity, manager);

      const withRelations = await manager
        .getRepository(LeaveBalanceEntity)
        .createQueryBuilder('leaveBalance')
        .where('leaveBalance.id = :id', { id: saved.id })
        .getOne();

      if (!withRelations) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_NOT_FOUND,
          'Leave balance not found after creation',
        );
      }

      const responseDomain = LeaveBalanceMapper.toDomain(withRelations);
      responseDomain.employee = LeaveBalanceMapper.mapUserSnapshot(user);
      const snapshots = LeaveBalanceMapper.mapPolicySnapshots(
        policy,
        policy.leaveType,
      );
      responseDomain.leavePolicy = snapshots.leavePolicy;
      responseDomain.leaveType = snapshots.leaveType;

      return LeaveBalanceMapper.toResponse(responseDomain);
    });
  }

  async allocateAllForUser(
    userId: string,
    dto: AllocateUserLeaveBalancesDto,
    actor?: AuditActor,
  ): Promise<AllocateUserLeaveBalancesResponseDto> {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throwAppError(ErrorCode.USER_NOT_FOUND, 'User not found', { userId });
    }

    const policies = await this.resolveActivePoliciesWithLeaveType(
      dto.leavePolicyIds,
    );

    const periodStart = `${dto.year}-01-01`;
    const periodEnd = `${dto.year}-12-31`;
    const created: LeaveBalanceResponseDto[] = [];
    const skippedPolicies: AllocateUserLeaveBalancesSkippedPolicyDto[] = [];

    for (const policy of policies) {
      if (
        !assertPolicyCoversYear(
          policy.effectiveFrom,
          policy.effectiveTo,
          dto.year,
        )
      ) {
        skippedPolicies.push({
          leavePolicyId: policy.id,
          leavePolicyName: policy.name,
          reason:
            'Leave policy effective period does not cover the allocation year',
        });
        continue;
      }

      const existing = await this.leaveBalanceRepository.existsByUserPolicyYear(
        userId,
        policy.id,
        dto.year,
      );

      if (existing) {
        skippedPolicies.push({
          leavePolicyId: policy.id,
          leavePolicyName: policy.name,
          reason: 'Leave balance already exists for this policy and year',
        });
        continue;
      }

      const priorBalance =
        await this.leaveBalanceRepository.findByUserPolicyYear(
          userId,
          policy.id,
          dto.year - 1,
        );

      const computed = await this.leaveAllocationEngine.computeAllocation({
        policy,
        user,
        yearLabel: dto.year,
        periodStart,
        periodEnd,
        priorBalance,
      });

      if (computed.skipReason === 'ineligible') {
        skippedPolicies.push({
          leavePolicyId: policy.id,
          leavePolicyName: policy.name,
          reason: 'Employee does not satisfy leave eligibility rules',
        });
        continue;
      }

      if (computed.skipReason === 'benefit_not_eligible') {
        skippedPolicies.push({
          leavePolicyId: policy.id,
          leavePolicyName: policy.name,
          reason:
            'Employee has not completed the minimum service period required for leave benefits',
        });
        continue;
      }

      if (computed.skipReason === 'no_matching_slab') {
        skippedPolicies.push({
          leavePolicyId: policy.id,
          leavePolicyName: policy.name,
          reason: 'No matching leave quota slab for employee experience',
        });
        continue;
      }

      const domain = new LeaveBalanceDomain({
        userId,
        leavePolicyId: policy.id,
        year: dto.year,
        allocatedDays: computed.allocatedDays,
        carryForwardDays: computed.carryForwardDays,
        usedDays: 0,
        createdBy: actor?.id,
      });

      try {
        const entity = LeaveBalanceMapper.toEntity(domain);
        const saved = await this.leaveBalanceRepository.create(entity);

        const responseDomain = LeaveBalanceMapper.toDomain(saved);
        responseDomain.employee = LeaveBalanceMapper.mapUserSnapshot(user);
        const snapshots = LeaveBalanceMapper.mapPolicySnapshots(
          policy,
          policy.leaveType,
        );
        responseDomain.leavePolicy = snapshots.leavePolicy;
        responseDomain.leaveType = snapshots.leaveType;

        created.push(LeaveBalanceMapper.toResponse(responseDomain));
      } catch (error) {
        if (this.isUniqueViolation(error)) {
          skippedPolicies.push({
            leavePolicyId: policy.id,
            leavePolicyName: policy.name,
            reason: 'Leave balance already exists for this policy and year',
          });
          continue;
        }

        throw error;
      }
    }

    const allocated = created.length;

    return {
      userId,
      year: dto.year,
      totalPolicies: policies.length,
      allocated,
      skipped: skippedPolicies.length,
      created,
      skippedPolicies,
      message: `Allocated ${allocated} of ${policies.length} applicable leave policies for year ${dto.year}.`,
    };
  }

  private async resolveActivePoliciesWithLeaveType(
    leavePolicyIds?: string[],
  ): Promise<LeavePolicyEntity[]> {
    const policyIds = leavePolicyIds?.length
      ? leavePolicyIds
      : (await this.leavePolicyRepository.findAllActiveNonDeleted()).map(
          (policy) => policy.id,
        );

    const policies = await Promise.all(
      policyIds.map((policyId) =>
        this.leavePolicyRepository.findWithLeaveTypeById(policyId),
      ),
    );

    if (leavePolicyIds?.length) {
      const missingIds = leavePolicyIds.filter(
        (policyId, index) =>
          !policies[index] ||
          policies[index]!.deletedAt ||
          !policies[index]!.isActive,
      );

      if (missingIds.length > 0) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_NOT_FOUND,
          'One or more leave policies not found or inactive',
          { leavePolicyIds: missingIds },
        );
      }
    }

    return policies.filter(
      (policy): policy is LeavePolicyEntity =>
        !!policy && !policy.deletedAt && policy.isActive,
    );
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!(error instanceof Error)) {
      return false;
    }

    const driverError = (error as { driverError?: { code?: string } })
      .driverError;
    return driverError?.code === '23505';
  }
}
