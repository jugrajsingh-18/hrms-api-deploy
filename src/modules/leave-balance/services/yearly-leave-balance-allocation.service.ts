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
  YearlyAllocationPayload,
} from '../../event-queue/domain/event-queue.domain';
import { EventQueueRepository } from '../../event-queue/infrastructure/repositories/event-queue.repository';
import { JobPortalNotificationEventType } from '../../notification/domain/job-portal-notification-event-type.enum';
import { NotificationEventService } from '../../notification/services/notification-event.service';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { UserRepository } from '../../user/infrastructure/repositories/user.repository';
import { LeaveAllocationJobConfigService } from '../config/leave-allocation-job.config';
import { YearlyAllocationJobResponseDto } from '../dto/yearly-allocation-job-response.dto';
import { LeaveBalanceRepository } from '../infrastructure/repositories/leave-balance.repository';
import { LeaveBalanceDomain } from '../domain/leave-balance.domain';
import { LeaveBalanceMapper } from '../mapper/leave-balance.mapper';
import {
  assertPolicyCoversPeriod,
  getPolicyYearPeriod,
  resolveUpcomingPolicyYear,
} from '../utils/policy-year.util';
import { LeaveAllocationEngineService } from './leave-allocation-engine.service';

export type RunForPolicyOptions = {
  trigger: 'scheduled' | 'manual';
  targetYear?: number;
  dryRun?: boolean;
  actor?: AuditActor;
  asOfDate?: Date;
};

@Injectable()
export class YearlyLeaveBalanceAllocationService {
  private readonly logger = new Logger(
    YearlyLeaveBalanceAllocationService.name,
  );

  constructor(
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly userRepository: UserRepository,
    private readonly leaveBalanceRepository: LeaveBalanceRepository,
    private readonly eventQueueRepository: EventQueueRepository,
    private readonly leaveAllocationEngine: LeaveAllocationEngineService,
    private readonly auditLogService: AuditLogService,
    private readonly jobConfigService: LeaveAllocationJobConfigService,
    private readonly notificationEventService: NotificationEventService,
  ) {}

  async runForPolicy(
    leavePolicyId: string,
    options: RunForPolicyOptions,
  ): Promise<YearlyAllocationJobResponseDto> {
    const lockKey = `yearly_leave_allocation:${leavePolicyId}`;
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
          {
            leavePolicyId,
          },
        );
      }

      if (!policy.isActive) {
        throwAppError(
          ErrorCode.LEAVE_BALANCE_POLICY_INACTIVE,
          'Leave policy is inactive',
          { leavePolicyId },
        );
      }

      const policyYear = options.targetYear
        ? getPolicyYearPeriod(policy.effectiveFrom, options.targetYear)
        : resolveUpcomingPolicyYear(policy.effectiveFrom, asOfDate);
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
          'Leave policy effective period does not cover the target allocation period  ',
          {
            effectiveFrom: policy.effectiveFrom,
            effectiveTo: policy.effectiveTo,
            periodStart: policyYear.periodStart,
            periodEnd: policyYear.periodEnd,
          },
        );
      }

      const idempotencyKey = `${EventQueueType.YEARLY_LEAVE_BALANCE_ALLOCATION}:${leavePolicyId}:${policyYear.yearLabel}:${runDate}`;

      const existingRun =
        await this.eventQueueRepository.findByIdempotencyKey(idempotencyKey);

      if (
        existingRun &&
        (existingRun.status === EventQueueStatus.COMPLETED ||
          existingRun.status === EventQueueStatus.PARTIAL)
      ) {
        throwAppError(
          ErrorCode.LEAVE_ALLOCATION_JOB_ALREADY_COMPLETED,
          'Yearly allocation already completed for this policy, year, and date',
          { eventQueueId: existingRun.id },
        );
      }

      const running =
        await this.eventQueueRepository.findRunningForPolicy(leavePolicyId);

      if (running) {
        throwAppError(
          ErrorCode.LEAVE_ALLOCATION_JOB_ALREADY_RUNNING,
          'Yearly allocation job is already running for this policy',
          { eventQueueId: running.id },
        );
      }

      lockAcquired =
        await this.eventQueueRepository.tryAcquireAdvisoryLock(lockKey);

      if (!lockAcquired) {
        throwAppError(
          ErrorCode.LEAVE_ALLOCATION_JOB_LOCK_FAILED,
          'Could not acquire lock for yearly allocation job',
          { leavePolicyId },
        );
      }

      const payload: YearlyAllocationPayload = {
        leavePolicyId,
        targetYear: policyYear.yearLabel,
        trigger: options.trigger,
        dryRun: options.dryRun ?? false,
      };

      const eventRun = existingRun
        ? existingRun
        : await this.eventQueueRepository.createRun({
            eventType: EventQueueType.YEARLY_LEAVE_BALANCE_ALLOCATION,
            idempotencyKey,
            payload,
            createdBy: options.actor?.id,
          });

      await this.eventQueueRepository.markRunning(eventRun.id);

      const { batchSize } = this.jobConfigService.getConfig();
      const totalEmployees = await this.userRepository.countActiveEmployees();

      let processedCount = 0;
      let skippedCount = 0;
      let failedCount = 0;
      const failureDetails: EventQueueFailureDetail[] = [];
      const processedUserIds: string[] = [];

      for (let offset = 0; offset < totalEmployees; offset += batchSize) {
        const employees = await this.userRepository.findActiveEmployeesBatch(
          offset,
          batchSize,
        );

        for (const user of employees) {
          try {
            const result = await this.processEmployee({
              policy,
              user,
              policyYear,
              dryRun: options.dryRun ?? false,
              actorId: options.actor?.id,
            });

            if (result === 'processed') {
              processedCount += 1;
              processedUserIds.push(user.id);
            } else if (result === 'skipped') {
              skippedCount += 1;
            }
          } catch (error) {
            failedCount += 1;
            failureDetails.push({
              userId: user.id,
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
              `Yearly allocation employee failed policyId="${leavePolicyId}" userId="${user.id}" eventQueueId="${eventRun.id}"`,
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
        message: `Yearly allocation ${finalStatus}: processed=${processedCount} skipped=${skippedCount} failed=${failedCount}`,
      };

      await this.auditLogService.recordChange({
        actor: options.actor,
        module: 'leave_management',
        entityType: 'yearly_leave_allocation',
        entityId: eventRun.id,
        action: AuditAction.CREATE,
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

      if (!(options.dryRun ?? false) && processedUserIds.length > 0) {
        await this.notifyBalanceUpdated({
          leavePolicyId,
          targetYear: policyYear.yearLabel,
          recipientUserIds: processedUserIds,
          actorId: options.actor?.id,
        });
      }

      this.logger.log(
        `Yearly allocation completed policyId="${leavePolicyId}" targetYear=${policyYear.yearLabel} eventQueueId="${eventRun.id}" processed=${processedCount} skipped=${skippedCount} failed=${failedCount}`,
      );

      if (failedCount > 0) {
        this.logger.warn(
          `Yearly allocation had failures policyId="${leavePolicyId}" failed=${failedCount} eventQueueId="${eventRun.id}"`,
        );
      }

      return response;
    } finally {
      if (lockAcquired) {
        await this.eventQueueRepository.releaseAdvisoryLock(lockKey);
      }
    }
  }

  private async processEmployee(input: {
    policy: Awaited<
      ReturnType<LeavePolicyRepository['findWithLeaveTypeById']>
    > &
      object;
    user: Awaited<
      ReturnType<UserRepository['findActiveEmployeesBatch']>
    >[number];
    policyYear: ReturnType<typeof getPolicyYearPeriod>;
    dryRun: boolean;
    actorId?: string;
  }): Promise<'processed' | 'skipped'> {
    const { policy, user, policyYear, dryRun, actorId } = input;

    const exists = await this.leaveBalanceRepository.existsByUserPolicyYear(
      user.id,
      policy.id,
      policyYear.yearLabel,
    );

    if (exists) {
      return 'skipped';
    }

    const computed = await this.leaveAllocationEngine.computeAllocation({
      policy,
      user,
      yearLabel: policyYear.yearLabel,
      periodStart: policyYear.periodStart,
      periodEnd: policyYear.periodEnd,
    });

    if (computed.skipReason) {
      return 'skipped';
    }

    if (dryRun) {
      return 'processed';
    }

    const domain = new LeaveBalanceDomain({
      userId: user.id,
      leavePolicyId: policy.id,
      year: policyYear.yearLabel,
      allocatedDays: computed.allocatedDays,
      carryForwardDays: computed.carryForwardDays,
      usedDays: 0,
      createdBy: actorId,
    });

    const entity = LeaveBalanceMapper.toEntity(domain);

    try {
      await this.leaveBalanceRepository.create(entity);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        return 'skipped';
      }
      throw error;
    }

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

  private async notifyBalanceUpdated(input: {
    leavePolicyId: string;
    targetYear: number;
    recipientUserIds: string[];
    actorId?: string;
  }): Promise<void> {
    try {
      await this.notificationEventService.enqueueJobPortalEvent(
        JobPortalNotificationEventType.LEAVE_BALANCE_UPDATED,
        {
          year: input.targetYear,
          leavePolicyId: input.leavePolicyId,
          recipientUserIds: input.recipientUserIds,
          linkUrl: '/dashboard/my-leave',
        },
        input.actorId,
      );
    } catch (error) {
      // Notification is best-effort; never fail a completed allocation run because of it.
      this.logger.warn(
        `Failed to enqueue leave balance updated notification policyId="${input.leavePolicyId}" targetYear=${input.targetYear}: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!(error instanceof Error)) {
      return false;
    }

    const driverError = (error as { driverError?: { code?: string } })
      .driverError;
    return driverError?.code === '23505';
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
