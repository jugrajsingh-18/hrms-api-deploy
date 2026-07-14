import { Injectable, Logger } from '@nestjs/common';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import {
  AuditAction,
  AuditSource,
} from '../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../audit-log/services/audit-log.service';
import {
  EventQueueFailureDetail,
  EventQueueStatus,
  EventQueueType,
  ExperienceSlabTransitionPayload,
} from '../../event-queue/domain/event-queue.domain';
import { EventQueueRepository } from '../../event-queue/infrastructure/repositories/event-queue.repository';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { ExperienceSlabJobConfigService } from '../config/experience-slab-job.config';
import { YearlyAllocationJobResponseDto } from '../dto/yearly-allocation-job-response.dto';
import { LeaveBalanceEntity } from '../infrastructure/entities/leave-balance.entity';
import { LeaveBalanceRepository } from '../infrastructure/repositories/leave-balance.repository';
import { findMatchingSlab } from '../utils/allocation-calculator.util';
import { EligibilityEvaluator } from '../utils/eligibility-evaluator.util';
import {
  calculateExperienceMonths,
  meetsBenefitMinServiceMonths,
} from '../utils/experience-calculator.util';
import {
  assertPolicyCoversPeriod,
  resolveCurrentPolicyYear,
} from '../utils/policy-year.util';
import { calculateSplitSlabQuotaForPeriod } from '../utils/split-slab-proration.util';

export type RunExperienceSlabTransitionOptions = {
  trigger: 'scheduled' | 'manual';
  dryRun?: boolean;
  actor?: AuditActor;
  asOfDate?: Date;
};

@Injectable()
export class ExperienceSlabTransitionService {
  private readonly logger = new Logger(ExperienceSlabTransitionService.name);

  constructor(
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly leaveBalanceRepository: LeaveBalanceRepository,
    private readonly eventQueueRepository: EventQueueRepository,
    private readonly auditLogService: AuditLogService,
    private readonly jobConfigService: ExperienceSlabJobConfigService,
  ) {}

  async runForPolicy(
    leavePolicyId: string,
    options: RunExperienceSlabTransitionOptions,
  ): Promise<YearlyAllocationJobResponseDto> {
    const lockKey = `experience_slab_transition:${leavePolicyId}`;
    let lockAcquired = false;

    try {
      const asOfDate = options.asOfDate ?? new Date();
      const runDate = this.formatDate(asOfDate);

      const policy =
        await this.leavePolicyRepository.findWithLeaveTypeById(leavePolicyId);

      if (!policy || policy.deletedAt) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_NOT_FOUND,
          'Leave policy not found',
          { leavePolicyId },
        );
      }

      if (!policy.isActive) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_POLICY_INACTIVE,
          'Leave policy is inactive',
          { leavePolicyId },
        );
      }

      const policyYear = resolveCurrentPolicyYear(
        policy.effectiveFrom,
        asOfDate,
      );

      if (
        !assertPolicyCoversPeriod(
          policy.effectiveFrom,
          policy.effectiveTo,
          policyYear.periodStart,
          policyYear.periodEnd,
        )
      ) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_POLICY_OUTSIDE_YEAR,
          'Leave policy effective period does not cover the current policy year',
          {
            effectiveFrom: policy.effectiveFrom,
            effectiveTo: policy.effectiveTo,
            periodStart: policyYear.periodStart,
            periodEnd: policyYear.periodEnd,
          },
        );
      }

      const idempotencyKey = `${EventQueueType.EXPERIENCE_SLAB_TRANSITION}:${leavePolicyId}:${policyYear.yearLabel}:${runDate}`;

      const existingRun =
        await this.eventQueueRepository.findByIdempotencyKey(idempotencyKey);

      if (
        existingRun &&
        (existingRun.status === EventQueueStatus.COMPLETED ||
          existingRun.status === EventQueueStatus.PARTIAL)
      ) {
        throwAppError(
          ErrorCode.EXPERIENCE_SLAB_JOB_ALREADY_COMPLETED,
          'Experience slab transition already completed for this policy, year, and date',
          { eventQueueId: existingRun.id },
        );
      }

      const running = await this.eventQueueRepository.findRunningForPolicy(
        leavePolicyId,
        EventQueueType.EXPERIENCE_SLAB_TRANSITION,
      );

      if (running) {
        throwAppError(
          ErrorCode.EXPERIENCE_SLAB_JOB_ALREADY_RUNNING,
          'Experience slab transition job is already running for this policy',
          { eventQueueId: running.id },
        );
      }

      lockAcquired =
        await this.eventQueueRepository.tryAcquireAdvisoryLock(lockKey);

      if (!lockAcquired) {
        throwAppError(
          ErrorCode.EXPERIENCE_SLAB_JOB_LOCK_FAILED,
          'Could not acquire lock for experience slab transition job',
          { leavePolicyId },
        );
      }

      const payload: ExperienceSlabTransitionPayload = {
        leavePolicyId,
        targetYear: policyYear.yearLabel,
        trigger: options.trigger,
        dryRun: options.dryRun ?? false,
      };

      const eventRun = existingRun
        ? existingRun
        : await this.eventQueueRepository.createRun({
            eventType: EventQueueType.EXPERIENCE_SLAB_TRANSITION,
            idempotencyKey,
            payload,
            createdBy: options.actor?.id,
          });

      await this.eventQueueRepository.markRunning(eventRun.id);

      const { batchSize } = this.jobConfigService.getConfig();
      const totalBalances = await this.leaveBalanceRepository.countByPolicyIdAndYear(
        leavePolicyId,
        policyYear.yearLabel,
      );

      let processedCount = 0;
      let skippedCount = 0;
      let failedCount = 0;
      const failureDetails: EventQueueFailureDetail[] = [];

      for (let offset = 0; offset < totalBalances; offset += batchSize) {
        const balances =
          await this.leaveBalanceRepository.findByPolicyIdAndYearWithUserBatch(
            leavePolicyId,
            policyYear.yearLabel,
            offset,
            batchSize,
          );

        for (const balance of balances) {
          try {
            const result = await this.processBalance({
              policy,
              balance,
              policyYear,
              asOfDate,
              dryRun: options.dryRun ?? false,
              actorId: options.actor?.id,
            });

            if (result === 'processed') {
              processedCount += 1;
            } else if (result === 'skipped') {
              skippedCount += 1;
            }
          } catch (error) {
            failedCount += 1;
            failureDetails.push({
              userId: balance.userId,
              reason:
                error instanceof Error
                  ? error.message
                  : 'Unknown processing error',
              code:
                error instanceof Error && 'code' in error
                  ? String((error as { code: unknown }).code)
                  : undefined,
            });

            this.logger.warn(
              `Experience slab transition failed policyId="${leavePolicyId}" userId="${balance.userId}" eventQueueId="${eventRun.id}"`,
            );
          }
        }

        await this.eventQueueRepository.updateProgress(eventRun.id, {
          processedCount,
          skippedCount,
          failedCount,
          failureDetails: failureDetails.length ? failureDetails : undefined,
        });
      }

      const finalStatus = this.resolveFinalStatus(
        processedCount,
        skippedCount,
        failedCount,
      );

      await this.eventQueueRepository.completeRun(eventRun.id, finalStatus, {
        processedCount,
        skippedCount,
        failedCount,
        failureDetails: failureDetails.length ? failureDetails : undefined,
      });

      const response: YearlyAllocationJobResponseDto = {
        eventQueueId: eventRun.id,
        leavePolicyId,
        targetYear: policyYear.yearLabel,
        status: finalStatus,
        processed: processedCount,
        skipped: skippedCount,
        failed: failedCount,
        failureDetails: failureDetails.length ? failureDetails : undefined,
        message: `Experience slab transition ${finalStatus}: processed=${processedCount} skipped=${skippedCount} failed=${failedCount}`,
      };

      await this.auditLogService.recordChange({
        actor: options.actor,
        module: 'leave_management',
        entityType: 'experience_slab_transition',
        entityId: eventRun.id,
        action: AuditAction.UPDATE,
        after: {
          leavePolicyId,
          targetYear: policyYear.yearLabel,
          status: finalStatus,
          processed: processedCount,
          skipped: skippedCount,
          failed: failedCount,
          dryRun: options.dryRun ?? false,
        },
        source: AuditSource.SYSTEM,
      });

      this.logger.log(
        `Experience slab transition completed policyId="${leavePolicyId}" targetYear=${policyYear.yearLabel} eventQueueId="${eventRun.id}" processed=${processedCount} skipped=${skippedCount} failed=${failedCount}`,
      );

      return response;
    } finally {
      if (lockAcquired) {
        await this.eventQueueRepository.releaseAdvisoryLock(lockKey);
      }
    }
  }

  private async processBalance(input: {
    policy: NonNullable<
      Awaited<ReturnType<LeavePolicyRepository['findWithLeaveTypeById']>>
    >;
    balance: LeaveBalanceEntity;
    policyYear: ReturnType<typeof resolveCurrentPolicyYear>;
    asOfDate: Date;
    dryRun: boolean;
    actorId?: string;
  }): Promise<'processed' | 'skipped'> {
    const { policy, balance, policyYear, asOfDate, dryRun, actorId } = input;
    const user = balance.user;

    if (!user) {
      return 'skipped';
    }

    if (!EligibilityEvaluator.evaluate(policy.leaveEligibilityRules, user)) {
      return 'skipped';
    }

    if (
      !meetsBenefitMinServiceMonths(
        policy.benefitMinServiceMonths,
        user,
        asOfDate,
      )
    ) {
      return 'skipped';
    }

    const yesterday = new Date(asOfDate);
    yesterday.setDate(yesterday.getDate() - 1);

    const experienceYesterday = calculateExperienceMonths(user, yesterday);
    const experienceToday = calculateExperienceMonths(user, asOfDate);

    const oldSlab = findMatchingSlab(
      policy.leavePolicyRules,
      experienceYesterday,
    );
    const newSlab = findMatchingSlab(policy.leavePolicyRules, experienceToday);

    if (!oldSlab || !newSlab) {
      return 'skipped';
    }

    if (newSlab.min_experience_months <= oldSlab.min_experience_months) {
      return 'skipped';
    }

    const transitionDate = this.formatDate(asOfDate);
    const allocatedDays = calculateSplitSlabQuotaForPeriod(
      oldSlab.annual_quota,
      newSlab.annual_quota,
      policyYear.periodStart,
      policyYear.periodEnd,
      transitionDate,
      user.joiningDate,
    );

    const currentAllocatedDays = Number(balance.allocatedDays);
    if (Math.abs(allocatedDays - currentAllocatedDays) < 0.01) {
      return 'skipped';
    }

    const carryForwardDays = Number(balance.carryForwardDays);
    const usedDays = Number(balance.usedDays);
    const totalAvailable = allocatedDays + carryForwardDays;

    if (usedDays > totalAvailable) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_APPLY_INCOMPATIBLE_BALANCE,
        'Recalculated balance would be lower than used leave days',
        {
          leavePolicyId: policy.id,
          userId: balance.userId,
          leaveBalanceId: balance.id,
          usedDays,
          allocatedDays,
          carryForwardDays,
        },
      );
    }

    if (dryRun) {
      return 'processed';
    }

    await this.leaveBalanceRepository.updateAllocation(balance.id, {
      allocatedDays,
      carryForwardDays,
      updatedBy: actorId,
    });

    return 'processed';
  }

  private resolveFinalStatus(
    processed: number,
    skipped: number,
    failed: number,
  ): EventQueueStatus {
    if (failed > 0 && processed === 0 && skipped === 0) {
      return EventQueueStatus.FAILED;
    }

    if (failed > 0) {
      return EventQueueStatus.PARTIAL;
    }

    return EventQueueStatus.COMPLETED;
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
