import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import {
  buildPaginatedResult,
  PaginatedResult,
} from '../../../common/dto/paginated-response.dto';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { handleModuleError } from '../../../common/utils/handle-module-error.util';
import { AuditAction } from '../../audit-log/domain/audit-log.domain';
import { AuditLogService } from '../../audit-log/services/audit-log.service';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { HolidayService } from '../../holiday/service/holiday.service';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { UserRepository } from '../../user/infrastructure/repositories/user.repository';
import { ApproveLeaveApplicationDto } from '../dto/approve-leave-application.dto';
import { CancelLeaveApplicationDto } from '../dto/cancel-leave-application.dto';
import { CreateLeaveApplicationDto } from '../dto/create-leave-application.dto';
import { ListLeaveApplicationsQueryDto } from '../dto/list-leave-applications-query.dto';
import { LeaveApplicationResponseDto } from '../dto/leave-application-response.dto';
import { RejectLeaveApplicationDto } from '../dto/reject-leave-application.dto';
import { UpdateLeaveApplicationDto } from '../dto/update-leave-application.dto';
import { LeaveApplicationEntity } from '../infrastructure/entities/leave-application.entity';
import { LeaveApplicationRepository } from '../infrastructure/repositories/leave-application.repository';
import { LeaveApplicationMapper } from '../mapper/leave-application.mapper';
import { LeaveApplicationAccessService } from './leave-application-access.service';
import { LeaveApplicationNotificationService } from './leave-application-notification.service';
import { LeaveDayCalculationService } from './leave-day-calculation.service';
import { LeaveBalanceRepository } from '../../leave-balance/infrastructure/repositories/leave-balance.repository';
import {
  computeRemainingDays,
  roundLeaveDays,
} from '../../leave-balance/utils/balance-adjustment.util';
import { LeavePolicyEntity } from '../../leave-policy/infrastructure/entities/leave-policy.entity';

type ValidatedLeaveApplicationInput = {
  leavePolicyId: string;
  fromDate: string;
  toDate: string;
  isHalfDay: boolean;
  halfDayType?: 'first_half' | 'second_half';
  reason: string;
  documentUrl?: string;
  numberOfDays: number;
  policy: LeavePolicyEntity;
};

const isWeekendDate = (dateStr: string): boolean => {
  const day = new Date(`${dateStr}T00:00:00.000Z`).getUTCDay();
  return day === 0 || day === 6;
};

const isBirthdayLeaveType = (leaveTypeName?: string): boolean =>
  (leaveTypeName ?? '').toLowerCase().includes('birthday');

const extractMonthDay = (dateStr?: string): string | null => {
  if (!dateStr || dateStr.length < 10) {
    return null;
  }
  return dateStr.slice(5, 10);
};

@Injectable()
export class LeaveApplicationService {
  private readonly logger = new Logger(LeaveApplicationService.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly repository: LeaveApplicationRepository,
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly leaveBalanceRepository: LeaveBalanceRepository,
    private readonly leaveApplicationAccessService: LeaveApplicationAccessService,
    private readonly leaveApplicationNotificationService: LeaveApplicationNotificationService,
    private readonly leaveDayCalculationService: LeaveDayCalculationService,
    private readonly holidayService: HolidayService,
    private readonly auditLogService: AuditLogService,
    private readonly userRepository: UserRepository,
  ) {}

  async create(
    dto: CreateLeaveApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<LeaveApplicationResponseDto> {
    try {
      const validated = await this.validateApplicationInput({
        userId: actor.id,
        leavePolicyId: dto.leavePolicyId,
        fromDate: dto.fromDate,
        toDate: dto.toDate,
        isHalfDay: dto.isHalfDay,
        halfDayType: dto.halfDayType,
        reason: dto.reason,
        documentUrl: dto.documentUrl,
      });

      const actorUser = await this.userRepository.findById(actor.id);
      const entity = new LeaveApplicationEntity();
      entity.userId = actor.id;
      entity.leavePolicyId = validated.leavePolicyId;
      entity.fromDate = validated.fromDate;
      entity.toDate = validated.toDate;
      entity.isHalfDay = validated.isHalfDay;
      entity.halfDayType = validated.halfDayType;
      entity.numberOfDays = validated.numberOfDays;
      entity.reason = validated.reason;
      entity.documentUrl = validated.documentUrl;
      entity.leavePolicySnapshot = this.buildPolicySnapshot(validated.policy);
      entity.status = 'pending';
      entity.reviewedBy = actorUser?.managerId;
      entity.createdBy = actor.id;
      entity.updatedBy = actor.id;

      this.logger.log(
        `Creating leave application userId="${actor.id}" policyId="${dto.leavePolicyId}" from="${dto.fromDate}" to="${dto.toDate}" days=${validated.numberOfDays}`,
      );

      const created = await this.repository.create(entity);
      const populated = await this.repository.findOneByIdWithRelations(
        created.id,
      );
      if (!populated) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id: created.id },
        );
      }

      const response = LeaveApplicationMapper.withRelations(populated);

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_application',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Create leave application');
    }
  }

  async update(
    id: string,
    dto: UpdateLeaveApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<LeaveApplicationResponseDto> {
    try {
      const existing = await this.repository.findOneByIdWithRelations(id);
      if (!existing) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      const actorCapabilities =
        await this.leaveApplicationAccessService.resolveActorCapabilities(
          actor,
        );
      this.leaveApplicationAccessService.assertCanUpdate(
        {
          status: existing.status,
          userId: existing.userId,
          reviewedBy: existing.reviewedBy,
          fromDate: existing.fromDate,
          deletedAt: existing.deletedAt,
        },
        actorCapabilities,
      );

      const validated = await this.validateApplicationInput({
        userId: existing.userId,
        leavePolicyId: dto.leavePolicyId ?? existing.leavePolicyId,
        fromDate: dto.fromDate ?? existing.fromDate,
        toDate: dto.toDate ?? existing.toDate,
        isHalfDay: dto.isHalfDay ?? existing.isHalfDay,
        halfDayType:
          dto.halfDayType !== undefined
            ? dto.halfDayType
            : existing.halfDayType,
        reason: dto.reason ?? existing.reason,
        documentUrl:
          dto.documentUrl !== undefined
            ? dto.documentUrl
            : existing.documentUrl,
        excludeApplicationId: id,
      });

      const before = LeaveApplicationMapper.withRelations(existing);

      await this.repository.update(id, {
        leavePolicyId: validated.leavePolicyId,
        fromDate: validated.fromDate,
        toDate: validated.toDate,
        isHalfDay: validated.isHalfDay,
        halfDayType: validated.halfDayType,
        numberOfDays: validated.numberOfDays,
        reason: validated.reason,
        documentUrl: validated.documentUrl,
        leavePolicySnapshot: this.buildPolicySnapshot(
          validated.policy,
        ) as never,
        updatedBy: actor.id,
      });

      const updated = await this.repository.findOneByIdWithRelations(id);
      if (!updated) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      const response = LeaveApplicationMapper.withRelations(updated);

      this.logger.log(
        `Updated leave application id="${id}" userId="${existing.userId}" days=${validated.numberOfDays}`,
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_application',
        entityId: response.id,
        action: AuditAction.UPDATE,
        before,
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Update leave application');
    }
  }

  async cancel(
    id: string,
    dto: CancelLeaveApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<LeaveApplicationResponseDto> {
    try {
      const existing = await this.repository.findOneByIdWithRelations(id);
      if (!existing) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      const actorCapabilities =
        await this.leaveApplicationAccessService.resolveActorCapabilities(
          actor,
        );
      const todayStr = new Date().toISOString().slice(0, 10);
      this.leaveApplicationAccessService.assertCanCancel(
        {
          status: existing.status,
          userId: existing.userId,
          reviewedBy: existing.reviewedBy,
          fromDate: existing.fromDate,
          deletedAt: existing.deletedAt,
        },
        actorCapabilities,
        todayStr,
      );

      const before = LeaveApplicationMapper.withRelations(existing);
      const previousStatus = existing.status;

      await this.dataSource.transaction(async (manager) => {
        const locked = await this.repository.findOneByIdForUpdate(id, manager);
        if (!locked) {
          throwAppError(
            ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
            'Leave application not found',
            { id },
          );
        }

        if (locked.status === 'cancelled') {
          throwAppError(
            ErrorCode.LEAVE_APPLICATION_ALREADY_CANCELLED,
            'Leave application is already cancelled',
          );
        }

        this.leaveApplicationAccessService.assertCanCancel(
          {
            status: locked.status,
            userId: locked.userId,
            reviewedBy: locked.reviewedBy,
            fromDate: locked.fromDate,
            deletedAt: locked.deletedAt,
          },
          actorCapabilities,
          todayStr,
        );

        if (locked.status === 'approved') {
          await this.restoreLeaveBalance(
            {
              userId: locked.userId,
              leavePolicyId: locked.leavePolicyId,
              fromDate: locked.fromDate,
              numberOfDays: Number(locked.numberOfDays),
            },
            actor.id,
            manager,
          );
        }

        await this.repository.update(
          id,
          {
            status: 'cancelled',
            cancellationReason: dto.cancellationReason,
            updatedBy: actor.id,
          },
          manager,
        );
      });

      const updated = await this.repository.findOneByIdWithRelations(id);
      if (!updated) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      const response = LeaveApplicationMapper.withRelations(updated);

      this.logger.log(
        `Cancelled leave application id="${id}" previousStatus="${previousStatus}" actorId="${actor.id}"`,
      );

      await this.leaveApplicationNotificationService.notifyReviewerOfCancellation(
        {
          applicationId: id,
          reviewerId: existing.reviewedBy,
          employeeName: existing.user
            ? `${existing.user.firstName} ${existing.user.lastName}`.trim()
            : undefined,
          cancellationReason: dto.cancellationReason,
        },
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_application',
        entityId: response.id,
        action: AuditAction.UPDATE,
        before,
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Cancel leave application');
    }
  }

  async approve(
    id: string,
    dto: ApproveLeaveApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<LeaveApplicationResponseDto> {
    try {
      const existing = await this.repository.findOneByIdWithRelations(id);
      if (!existing) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      await this.leaveApplicationAccessService.assertCanAccessUser(
        actor,
        existing.userId,
      );

      const actorCapabilities =
        await this.leaveApplicationAccessService.resolveActorCapabilities(
          actor,
        );
      this.leaveApplicationAccessService.assertCanApprove(
        {
          status: existing.status,
          userId: existing.userId,
          reviewedBy: existing.reviewedBy,
          fromDate: existing.fromDate,
          deletedAt: existing.deletedAt,
        },
        actorCapabilities,
      );

      const before = LeaveApplicationMapper.withRelations(existing);

      await this.dataSource.transaction(async (manager) => {
        const locked = await this.repository.findOneByIdForUpdate(id, manager);
        if (!locked) {
          throwAppError(
            ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
            'Leave application not found',
            { id },
          );
        }

        if (locked.status !== 'pending') {
          throwAppError(
            ErrorCode.LEAVE_APPLICATION_ALREADY_REVIEWED,
            'Leave application has already been reviewed',
            { status: locked.status },
          );
        }

        this.leaveApplicationAccessService.assertCanApprove(
          {
            status: locked.status,
            userId: locked.userId,
            reviewedBy: locked.reviewedBy,
            fromDate: locked.fromDate,
            deletedAt: locked.deletedAt,
          },
          actorCapabilities,
        );

        await this.consumeLeaveBalance(
          {
            userId: locked.userId,
            leavePolicyId: locked.leavePolicyId,
            fromDate: locked.fromDate,
            numberOfDays: Number(locked.numberOfDays),
          },
          actor.id,
          manager,
        );

        await this.repository.update(
          id,
          {
            status: 'approved',
            reviewedBy: actor.id,
            reviewedAt: new Date(),
            reviewerComments: dto.reviewerComments,
            updatedBy: actor.id,
          },
          manager,
        );
      });

      const updated = await this.repository.findOneByIdWithRelations(id);
      if (!updated) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      const response = LeaveApplicationMapper.withRelations(updated);

      this.logger.log(
        `Approved leave application id="${id}" reviewerId="${actor.id}" days=${existing.numberOfDays}`,
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_application',
        entityId: response.id,
        action: AuditAction.UPDATE,
        before,
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Approve leave application');
    }
  }

  async reject(
    id: string,
    dto: RejectLeaveApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<LeaveApplicationResponseDto> {
    try {
      const existing = await this.repository.findOneByIdWithRelations(id);
      if (!existing) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      await this.leaveApplicationAccessService.assertCanAccessUser(
        actor,
        existing.userId,
      );

      const actorCapabilities =
        await this.leaveApplicationAccessService.resolveActorCapabilities(
          actor,
        );
      this.leaveApplicationAccessService.assertCanReject(
        {
          status: existing.status,
          userId: existing.userId,
          reviewedBy: existing.reviewedBy,
          fromDate: existing.fromDate,
          deletedAt: existing.deletedAt,
        },
        actorCapabilities,
      );

      const before = LeaveApplicationMapper.withRelations(existing);

      await this.dataSource.transaction(async (manager) => {
        const locked = await this.repository.findOneByIdForUpdate(id, manager);
        if (!locked) {
          throwAppError(
            ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
            'Leave application not found',
            { id },
          );
        }

        if (locked.status !== 'pending') {
          throwAppError(
            ErrorCode.LEAVE_APPLICATION_ALREADY_REVIEWED,
            'Leave application has already been reviewed',
            { status: locked.status },
          );
        }

        this.leaveApplicationAccessService.assertCanReject(
          {
            status: locked.status,
            userId: locked.userId,
            reviewedBy: locked.reviewedBy,
            fromDate: locked.fromDate,
            deletedAt: locked.deletedAt,
          },
          actorCapabilities,
        );

        await this.repository.update(
          id,
          {
            status: 'rejected',
            reviewedBy: actor.id,
            reviewedAt: new Date(),
            reviewerComments: dto.reviewerComments,
            updatedBy: actor.id,
          },
          manager,
        );
      });

      const updated = await this.repository.findOneByIdWithRelations(id);
      if (!updated) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      const response = LeaveApplicationMapper.withRelations(updated);

      this.logger.log(
        `Rejected leave application id="${id}" reviewerId="${actor.id}"`,
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_application',
        entityId: response.id,
        action: AuditAction.UPDATE,
        before,
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Reject leave application');
    }
  }

  private buildPolicySnapshot(
    policy: LeavePolicyEntity,
  ): Record<string, unknown> {
    return {
      id: policy.id,
      name: policy.name,
      leaveTypeId: policy.leaveTypeId,
      isPaid: policy.isPaid,
      isHalfDayAllowed: policy.isHalfDayAllowed,
      requiresDocument: policy.requiresDocument,
      minNoticeDays: policy.minNoticeDays,
      sandwichRule: policy.sandwichRule,
      disableQuotaProration: policy.disableQuotaProration,
      leavePolicyRules: policy.leavePolicyRules,
      leaveEligibilityRules: policy.leaveEligibilityRules ?? null,
      effectiveFrom: policy.effectiveFrom,
      effectiveTo: policy.effectiveTo,
    };
  }

  private async validateApplicationInput(input: {
    userId: string;
    leavePolicyId: string;
    fromDate: string;
    toDate: string;
    isHalfDay: boolean;
    halfDayType?: 'first_half' | 'second_half';
    reason?: string;
    documentUrl?: string;
    excludeApplicationId?: string;
  }): Promise<ValidatedLeaveApplicationInput> {
    if (input.toDate < input.fromDate) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_INVALID_DATE_RANGE,
        'Invalid leave date range',
      );
    }

    if (input.isHalfDay && input.fromDate !== input.toDate) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_INVALID_HALF_DAY,
        'Half day leave must be a single-day range',
      );
    }

    if (input.isHalfDay && !input.halfDayType) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_INVALID_HALF_DAY,
        'Half day type is required when isHalfDay is true',
      );
    }

    if (!input.isHalfDay && input.halfDayType) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_INVALID_HALF_DAY,
        'Half day type is only valid when isHalfDay is true',
      );
    }

    const policy = await this.leavePolicyRepository.findWithLeaveTypeById(
      input.leavePolicyId,
    );

    if (!policy || policy.deletedAt) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_NOT_FOUND,
        'Leave policy not found',
        { leavePolicyId: input.leavePolicyId },
      );
    }

    if (!policy.isActive) {
      throwAppError(
        ErrorCode.LEAVE_BALANCE_POLICY_INACTIVE,
        'Leave policy is inactive',
        { leavePolicyId: input.leavePolicyId },
      );
    }

    if (isBirthdayLeaveType(policy.leaveType?.name)) {
      const user = await this.userRepository.findById(input.userId);
      const userDobMonthDay = extractMonthDay(user?.dateOfBirth);
      const selectedMonthDay = extractMonthDay(input.fromDate);

      if (!userDobMonthDay) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_INVALID_DATE_RANGE,
          'Birthday leave can only be applied when date of birth is available',
          { userId: input.userId },
        );
      }

      if (input.fromDate !== input.toDate) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_INVALID_DATE_RANGE,
          'Birthday leave must be applied for a single day',
          {
            fromDate: input.fromDate,
            toDate: input.toDate,
          },
        );
      }

      if (!selectedMonthDay || selectedMonthDay !== userDobMonthDay) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_INVALID_DATE_RANGE,
          'Birthday leave can only be applied on your birthday date',
          {
            fromDate: input.fromDate,
            dateOfBirth: user?.dateOfBirth,
          },
        );
      }
    }

    const BACKDATE_LIMIT_DAYS = 7;
    const todayStr = new Date().toISOString().slice(0, 10);

    const earliestBackdate = new Date();
    earliestBackdate.setUTCDate(
      earliestBackdate.getUTCDate() - BACKDATE_LIMIT_DAYS,
    );
    const earliestBackdateStr = earliestBackdate.toISOString().slice(0, 10);

    if (input.fromDate < earliestBackdateStr) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_NOTICE_PERIOD_NOT_MET,
        'Leave can only be backdated up to 7 days',
        { earliestBackdate: earliestBackdateStr },
      );
    }

    if (input.fromDate >= todayStr) {
      const minNoticeDate = new Date();
      minNoticeDate.setUTCDate(minNoticeDate.getUTCDate() + policy.minNoticeDays);
      const minNoticeDateStr = minNoticeDate.toISOString().slice(0, 10);
      if (input.fromDate < minNoticeDateStr) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOTICE_PERIOD_NOT_MET,
          'Leave notice period rule is not satisfied',
          {
            minNoticeDays: policy.minNoticeDays,
          },
        );
      }
    }

    if (policy.requiresDocument && !input.documentUrl) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_DOCUMENT_REQUIRED,
        'Supporting document is required for this leave policy',
      );
    }

    if (input.isHalfDay && !policy.isHalfDayAllowed) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_INVALID_HALF_DAY,
        'Half day leave is not allowed for this policy',
      );
    }

    const hasOverlap = await this.repository.hasOverlappingApplication({
      userId: input.userId,
      fromDate: input.fromDate,
      toDate: input.toDate,
      excludeId: input.excludeApplicationId,
    });

    if (hasOverlap) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_OVERLAP,
        'Overlapping leave application exists',
      );
    }

    const holidayDates = await this.holidayService.findLeaveExclusionDates(
      input.fromDate,
      input.toDate,
    );

    if (input.isHalfDay && !policy.sandwichRule) {
      const isNonWorkingDay =
        isWeekendDate(input.fromDate) || holidayDates.includes(input.fromDate);
      if (isNonWorkingDay) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_INVALID_HALF_DAY,
          'Half day leave cannot be applied on a weekend or holiday',
          { fromDate: input.fromDate },
        );
      }
    }

    const numberOfDays = await this.leaveDayCalculationService.calculate({
      fromDate: input.fromDate,
      toDate: input.toDate,
      isHalfDay: input.isHalfDay,
      sandwichRule: policy.sandwichRule,
      holidayDates,
    });

    if (numberOfDays <= 0) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_INVALID_DATE_RANGE,
        'No applicable leave days found for selected range',
      );
    }

    const targetYear = Number(input.fromDate.slice(0, 4));
    const balance = await this.leaveBalanceRepository.findByUserPolicyYear(
      input.userId,
      policy.id,
      targetYear,
    );

    if (!balance || Number(balance.remainingDays) < numberOfDays) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_INSUFFICIENT_BALANCE,
        'Insufficient leave balance',
        {
          required: numberOfDays,
          available: balance ? Number(balance.remainingDays) : 0,
        },
      );
    }

    return {
      leavePolicyId: input.leavePolicyId,
      fromDate: input.fromDate,
      toDate: input.toDate,
      isHalfDay: input.isHalfDay,
      halfDayType: input.halfDayType,
      reason: input.reason?.trim() ?? '',
      documentUrl: input.documentUrl,
      numberOfDays,
      policy,
    };
  }

  private async consumeLeaveBalance(
    input: {
      userId: string;
      leavePolicyId: string;
      fromDate: string;
      numberOfDays: number;
    },
    actorId: string,
    manager: EntityManager,
  ): Promise<void> {
    const targetYear = Number(input.fromDate.slice(0, 4));
    const balance = await this.leaveBalanceRepository.findByUserPolicyYear(
      input.userId,
      input.leavePolicyId,
      targetYear,
      manager,
    );

    if (!balance) {
      throwAppError(
        ErrorCode.LEAVE_BALANCE_NOT_FOUND,
        'Leave balance not found',
        {
          userId: input.userId,
          leavePolicyId: input.leavePolicyId,
          year: targetYear,
        },
      );
    }

    const locked = await this.leaveBalanceRepository.findByIdForUpdate(
      balance.id,
      manager,
    );

    if (!locked) {
      throwAppError(
        ErrorCode.LEAVE_BALANCE_NOT_FOUND,
        'Leave balance not found',
        { id: balance.id },
      );
    }

    const usedDays = roundLeaveDays(
      Number(locked.usedDays) + input.numberOfDays,
    );
    const remainingDays = computeRemainingDays({
      allocatedDays: Number(locked.allocatedDays),
      carryForwardDays: Number(locked.carryForwardDays),
      usedDays,
    });

    if (remainingDays < 0) {
      throwAppError(
        ErrorCode.LEAVE_APPLICATION_INSUFFICIENT_BALANCE,
        'Insufficient leave balance',
        {
          required: input.numberOfDays,
          available: Number(locked.remainingDays),
        },
      );
    }

    await this.leaveBalanceRepository.updateAdjustment(
      locked.id,
      {
        allocatedDays: Number(locked.allocatedDays),
        carryForwardDays: Number(locked.carryForwardDays),
        usedDays,
        updatedBy: actorId,
      },
      manager,
    );
  }

  private async restoreLeaveBalance(
    input: {
      userId: string;
      leavePolicyId: string;
      fromDate: string;
      numberOfDays: number;
    },
    actorId: string,
    manager: EntityManager,
  ): Promise<void> {
    const targetYear = Number(input.fromDate.slice(0, 4));
    const balance = await this.leaveBalanceRepository.findByUserPolicyYear(
      input.userId,
      input.leavePolicyId,
      targetYear,
      manager,
    );

    if (!balance) {
      throwAppError(
        ErrorCode.LEAVE_BALANCE_NOT_FOUND,
        'Leave balance not found',
        {
          userId: input.userId,
          leavePolicyId: input.leavePolicyId,
          year: targetYear,
        },
      );
    }

    const locked = await this.leaveBalanceRepository.findByIdForUpdate(
      balance.id,
      manager,
    );

    if (!locked) {
      throwAppError(
        ErrorCode.LEAVE_BALANCE_NOT_FOUND,
        'Leave balance not found',
        { id: balance.id },
      );
    }

    const usedDays = roundLeaveDays(
      Math.max(0, Number(locked.usedDays) - input.numberOfDays),
    );

    await this.leaveBalanceRepository.updateAdjustment(
      locked.id,
      {
        allocatedDays: Number(locked.allocatedDays),
        carryForwardDays: Number(locked.carryForwardDays),
        usedDays,
        updatedBy: actorId,
      },
      manager,
    );
  }

  async findAll(
    query: ListLeaveApplicationsQueryDto,
    actor: AuthenticatedUser,
  ): Promise<
    PaginatedResult<LeaveApplicationResponseDto> & {
      statusCounts: Record<'pending' | 'approved' | 'rejected' | 'cancelled', number>;
    }
  > {
    try {
      if (query.leaveFrom && query.leaveTo && query.leaveFrom > query.leaveTo) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_INVALID_DATE_RANGE,
          'Invalid leave date range',
        );
      }

      if (
        query.appliedFrom &&
        query.appliedTo &&
        query.appliedFrom > query.appliedTo
      ) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_INVALID_DATE_RANGE,
          'Invalid applied date range',
        );
      }

      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      const scope =
        await this.leaveApplicationAccessService.resolveAccessScope(actor);

      const listFilters = {
        search: query.search?.trim() || undefined,
        employeeId: query.employeeId,
        departmentId: query.departmentId,
        leaveTypeId: query.leaveTypeId,
        leavePolicyId: query.leavePolicyId,
        isHalfDay: query.isHalfDay,
        leaveFrom: query.leaveFrom,
        leaveTo: query.leaveTo,
        appliedFrom: query.appliedFrom,
        appliedTo: query.appliedTo,
        reviewedBy: query.reviewedBy,
        accessibleUserIds: scope.accessibleUserIds,
      };

      const [{ items, total }, statusCounts] = await Promise.all([
        this.repository.findAllPaginated({
          ...listFilters,
          page,
          limit,
          status: query.status,
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
        }),
        this.repository.countByStatus(listFilters),
      ]);

      return {
        ...buildPaginatedResult(
          items.map((item) => LeaveApplicationMapper.withRelations(item)),
          total,
          page,
          limit,
        ),
        statusCounts,
      };
    } catch (error) {
      handleModuleError(error, this.logger, 'List leave applications');
    }
  }

  async findById(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<LeaveApplicationResponseDto> {
    try {
      const item = await this.repository.findOneByIdWithRelations(id);
      if (!item) {
        throwAppError(
          ErrorCode.LEAVE_APPLICATION_NOT_FOUND,
          'Leave application not found',
          { id },
        );
      }

      await this.leaveApplicationAccessService.assertCanAccessUser(
        actor,
        item.userId,
      );

      return LeaveApplicationMapper.withRelations(item);
    } catch (error) {
      handleModuleError(error, this.logger, 'Get leave application');
    }
  }
}
