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
import { LeaveTypeService } from '../../leave-type/services/leave-type.service';
import { LeavePolicyDomain } from '../domain/leave-policy.domain';
import { UserService } from '../../user/services/user.service';
import { CreateLeavePolicyDto } from '../dto/create-leave-policy.dto';
import { LeavePolicyResponseDto } from '../dto/leave-policy-response.dto';
import { ListLeavePoliciesQueryDto } from '../dto/list-leave-policies-query.dto';
import {
  EligibilityGroupOperator,
  EligibilityOperator,
  LeaveEligibilityRuleDto,
  LeavePolicyRuleSlabDto,
} from '../dto/leave-policy-rules.dto';
import { UpdateLeavePolicyDto } from '../dto/update-leave-policy.dto';
import { UpdateLeavePolicyStatusDto } from '../dto/update-leave-policy-status.dto';
import { LeavePolicyMapper } from '../mapper/leave-policy.mapper';
import { LeavePolicyRepository } from '../infrastructure/repositories/leave-policy.repository';

const GROUP_OPERATORS = new Set<string>(
  Object.values(EligibilityGroupOperator),
);
const LEAF_OPERATORS = new Set<string>(Object.values(EligibilityOperator));

type LeavePolicyDateFields = {
  effectiveFrom: string;
  effectiveTo: string;
  carryForwardDate: string;
};

@Injectable()
export class LeavePolicyService {
  private readonly logger = new Logger(LeavePolicyService.name);

  constructor(
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly leaveTypeService: LeaveTypeService,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
  ) {}

  async create(
    createLeavePolicyDto: CreateLeavePolicyDto,
    actor?: AuditActor,
  ): Promise<LeavePolicyResponseDto> {
    try {
      const actorId = actor?.id ?? 'system';
      const effectiveFrom = createLeavePolicyDto.effectiveFrom;
      const effectiveTo = createLeavePolicyDto.effectiveTo;

      this.logger.log(
        `Creating leave policy leaveTypeId="${createLeavePolicyDto.leaveTypeId}" period="${effectiveFrom}..${effectiveTo}" actorId="${actorId}"`,
      );

      const leaveType = await this.ensureLeaveTypeIsActive(
        createLeavePolicyDto.leaveTypeId,
      );

      this.validateEffectiveDatesAndCarryForward(createLeavePolicyDto);
      this.validateRuleSemantics(createLeavePolicyDto);

      await this.ensurePolicyNameIsAvailable({
        leaveTypeId: leaveType.id,
        name: createLeavePolicyDto.name,
      });

      const domain = LeavePolicyMapper.fromDto(createLeavePolicyDto);
      domain.createdBy = actor?.id;

      if (domain.isActive) {
        await this.ensureActivatablePolicy(domain);
      }

      const entity = LeavePolicyMapper.toEntity(domain);
      const savedEntity = await this.leavePolicyRepository.createReplacingActive(
        entity,
        actor?.id,
      );

      const response = await this.toResponseWithAuditNames(
        LeavePolicyMapper.toDomain(savedEntity),
      );

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_policy',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      this.logger.log(
        `Leave policy created id="${response.id}" actorId="${actorId}"`,
      );

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Create leave policy');
    }
  }

  private async toResponseWithAuditNames(
    leavePolicy: LeavePolicyDomain,
  ): Promise<LeavePolicyResponseDto> {
    const auditActorNames = await this.findAuditActorNames([leavePolicy]);
    return this.toResponse(leavePolicy, auditActorNames);
  }

  private async findAuditActorNames(
    leavePolicies: LeavePolicyDomain[],
  ): Promise<Record<string, string>> {
    const actorIds = leavePolicies.flatMap((leavePolicy) => [
      leavePolicy.createdBy,
      leavePolicy.updatedBy,
    ]);

    return this.userService.findDisplayNamesByIds(
      actorIds.filter((actorId): actorId is string => Boolean(actorId)),
    );
  }

  private toResponse(
    leavePolicy: LeavePolicyDomain,
    auditActorNames: Record<string, string>,
  ): LeavePolicyResponseDto {
    const response = LeavePolicyMapper.toResponse(leavePolicy);

    return {
      ...response,
      createdByName: response.createdBy
        ? auditActorNames[response.createdBy]
        : undefined,
      updatedByName: response.updatedBy
        ? auditActorNames[response.updatedBy]
        : undefined,
    };
  }

  async findAll(
    query: ListLeavePoliciesQueryDto,
  ): Promise<PaginatedResult<LeavePolicyResponseDto>> {
    try {
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      const search = query.search?.trim() || undefined;

      this.logger.log(
        `Listing leave policies page=${page} limit=${limit} leaveTypeId="${query.leaveTypeId ?? ''}" search="${search ?? ''}"`,
      );

      const { items, total } =
        await this.leavePolicyRepository.findAllPaginated({
          page,
          limit,
          search,
          leaveTypeId: query.leaveTypeId,
          isActive: query.isActive,
          isPaid: query.isPaid,
          isHalfDayAllowed: query.isHalfDayAllowed,
          sandwichRule: query.sandwichRule,
          requiresDocument: query.requiresDocument,
          effectiveFrom: query.effectiveFrom,
          effectiveTo: query.effectiveTo,
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
        });

      const domains = items.map((entity) => LeavePolicyMapper.toDomain(entity));
      const auditActorNames = await this.findAuditActorNames(domains);

      return buildPaginatedResult(
        domains.map((domain) => this.toResponse(domain, auditActorNames)),
        total,
        page,
        limit,
      );
    } catch (error) {
      handleModuleError(error, this.logger, 'List leave policies');
    }
  }

  async findById(id: string): Promise<LeavePolicyResponseDto> {
    try {
      this.logger.log(`Fetching leave policy id="${id}"`);

      const entity = await this.leavePolicyRepository.findWithLeaveTypeById(id);
      if (!entity) {
        this.logger.warn(`Leave policy not found id="${id}"`);
        throwAppError(
          ErrorCode.LEAVE_POLICY_NOT_FOUND,
          'Leave policy not found',
          { leavePolicyId: id },
        );
      }

      return this.toResponseWithAuditNames(LeavePolicyMapper.toDomain(entity));
    } catch (error) {
      handleModuleError(error, this.logger, 'Get leave policy');
    }
  }

  async update(
    id: string,
    updateLeavePolicyDto: UpdateLeavePolicyDto,
    actor?: AuditActor,
  ): Promise<LeavePolicyResponseDto> {
    try {
      const actorId = actor?.id ?? 'system';
      this.logger.log(`Updating leave policy id="${id}" actorId="${actorId}"`);

      if (!this.hasUpdates(updateLeavePolicyDto)) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_UPDATE_PAYLOAD_REQUIRED,
          'At least one field must be provided',
        );
      }

      const existing = await this.findDomainByIdOrThrow(id);
      const before = LeavePolicyMapper.toResponse(existing);
      const merged = this.mergeForValidation(existing, updateLeavePolicyDto);
      const isDeactivating = this.isDeactivating(
        existing,
        updateLeavePolicyDto,
      );

      if (updateLeavePolicyDto.leaveTypeId !== undefined) {
        await this.ensureLeaveTypeIsActive(merged.leaveTypeId);
      }

      if (
        updateLeavePolicyDto.leaveTypeId !== undefined ||
        updateLeavePolicyDto.name !== undefined
      ) {
        await this.ensurePolicyNameIsAvailable({
          leaveTypeId: merged.leaveTypeId,
          name: merged.name,
          excludePolicyId: id,
        });
      }

      if (this.touchesDateFields(updateLeavePolicyDto)) {
        this.validateEffectiveDatesAndCarryForward(merged);
      }

      if (updateLeavePolicyDto.leavePolicyRules !== undefined) {
        this.validateLeavePolicyRules(updateLeavePolicyDto.leavePolicyRules);
      }

      if (updateLeavePolicyDto.leaveEligibilityRules != null) {
        this.validateEligibilityRule(
          updateLeavePolicyDto.leaveEligibilityRules,
        );
      }

      if (isDeactivating) {
        await this.ensureNotLastActivePolicy(existing);
      }

      if (merged.isActive && this.touchesConflictFields(updateLeavePolicyDto)) {
        await this.ensureActivatablePolicy(merged);
      }

      if (this.touchesUsageSensitiveFields(updateLeavePolicyDto)) {
        await this.ensurePolicyChangeDoesNotInvalidateUsage(
          id,
          merged,
          updateLeavePolicyDto,
        );
      }

      if (
        this.shouldSwitchActivePolicy(existing, merged, updateLeavePolicyDto)
      ) {
        await this.leavePolicyRepository.updateReplacingActive({
          policyId: id,
          leaveTypeId: merged.leaveTypeId,
          partial: LeavePolicyMapper.toUpdateEntity(
            updateLeavePolicyDto,
            actor?.id,
          ),
          deactivateOthers: true,
          updatedBy: actor?.id,
        });
      } else {
        await this.leavePolicyRepository.update(
          id,
          LeavePolicyMapper.toUpdateEntity(updateLeavePolicyDto, actor?.id),
        );
      }

      const updated = await this.findDomainByIdOrThrow(id);
      const response = await this.toResponseWithAuditNames(updated);

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_policy',
        entityId: id,
        action: AuditAction.UPDATE,
        before,
        after: response,
      });

      this.logger.log(`Leave policy updated id="${id}" actorId="${actorId}"`);

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Update leave policy');
    }
  }

  async updateStatus(
    id: string,
    updateStatusDto: UpdateLeavePolicyStatusDto,
    actor?: AuditActor,
  ): Promise<LeavePolicyResponseDto> {
    try {
      const actorId = actor?.id ?? 'system';
      const { isActive } = updateStatusDto;

      this.logger.log(
        `Updating leave policy status id="${id}" isActive=${isActive} actorId="${actorId}"`,
      );

      const existing = await this.findDomainByIdOrThrow(id);

      if (existing.isActive === isActive) {
        this.logger.log(
          `Leave policy status unchanged id="${id}" isActive=${isActive}`,
        );
        return this.toResponseWithAuditNames(existing);
      }

      const before = LeavePolicyMapper.toResponse(existing);

      if (isActive) {
        await this.ensureActivatablePolicy(existing);
        await this.leavePolicyRepository.updateReplacingActive({
          policyId: id,
          leaveTypeId: existing.leaveTypeId,
          partial: LeavePolicyMapper.toStatusUpdateEntity(isActive, actor?.id),
          deactivateOthers: true,
          updatedBy: actor?.id,
        });
      } else {
        await this.ensureNotLastActivePolicy(existing);
        await this.leavePolicyRepository.update(
          id,
          LeavePolicyMapper.toStatusUpdateEntity(isActive, actor?.id),
        );
      }

      const updated = await this.findDomainByIdOrThrow(id);
      const response = await this.toResponseWithAuditNames(updated);

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_policy',
        entityId: id,
        action: AuditAction.UPDATE,
        before,
        after: response,
      });

      this.logger.log(
        `Leave policy status updated id="${id}" isActive=${isActive} actorId="${actorId}"`,
      );

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Update leave policy status');
    }
  }

  async delete(id: string, actor?: AuditActor): Promise<void> {
    try {
      const actorId = actor?.id ?? 'system';
      this.logger.log(`Deleting leave policy id="${id}" actorId="${actorId}"`);

      const existing = await this.findDomainByIdOrThrow(id);

      if (existing.isActive && existing.leaveType?.isActive) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_DELETE_REQUIRES_INACTIVE_LEAVE_TYPE,
          'Leave policy cannot be deleted while both leave policy and its leave type are active',
          {
            leavePolicyId: id,
            leaveTypeId: existing.leaveType.id,
          },
        );
      }

      if (await this.leavePolicyRepository.isPolicyInUse(id)) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_IN_USE,
          'Leave policy cannot be deleted while it is referenced by balances or carry-forward records',
          { leavePolicyId: id },
        );
      }

      await this.leavePolicyRepository.softDelete(id, actorId);

      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_policy',
        entityId: id,
        action: AuditAction.DELETE,
        before: LeavePolicyMapper.toResponse(existing),
      });

      this.logger.log(`Leave policy deleted id="${id}" actorId="${actorId}"`);
    } catch (error) {
      handleModuleError(error, this.logger, 'Delete leave policy');
    }
  }

  private async findDomainByIdOrThrow(id: string): Promise<LeavePolicyDomain> {
    const entity = await this.leavePolicyRepository.findWithLeaveTypeById(id);
    if (!entity) {
      this.logger.warn(`Leave policy not found id="${id}"`);
      throwAppError(
        ErrorCode.LEAVE_POLICY_NOT_FOUND,
        'Leave policy not found',
        {
          leavePolicyId: id,
        },
      );
    }

    return LeavePolicyMapper.toDomain(entity);
  }

  private hasUpdates(dto: UpdateLeavePolicyDto): boolean {
    return (
      dto.leaveTypeId !== undefined ||
      dto.name !== undefined ||
      dto.effectiveFrom !== undefined ||
      dto.effectiveTo !== undefined ||
      dto.carryForwardDate !== undefined ||
      dto.isPaid !== undefined ||
      dto.isHalfDayAllowed !== undefined ||
      dto.sandwichRule !== undefined ||
      dto.disableQuotaProration !== undefined ||
      dto.requiresDocument !== undefined ||
      dto.minNoticeDays !== undefined ||
      dto.leavePolicyRules !== undefined ||
      dto.leaveEligibilityRules !== undefined ||
      dto.isActive !== undefined
    );
  }

  private mergeForValidation(
    existing: LeavePolicyDomain,
    dto: UpdateLeavePolicyDto,
  ): LeavePolicyDomain {
    return new LeavePolicyDomain({
      ...existing,
      leaveTypeId: dto.leaveTypeId ?? existing.leaveTypeId,
      name: dto.name ?? existing.name,
      effectiveFrom: dto.effectiveFrom ?? existing.effectiveFrom,
      effectiveTo: dto.effectiveTo ?? existing.effectiveTo,
      carryForwardDate: dto.carryForwardDate ?? existing.carryForwardDate,
      isPaid: dto.isPaid ?? existing.isPaid,
      isHalfDayAllowed: dto.isHalfDayAllowed ?? existing.isHalfDayAllowed,
      requiresDocument: dto.requiresDocument ?? existing.requiresDocument,
      minNoticeDays: dto.minNoticeDays ?? existing.minNoticeDays,
      sandwichRule: dto.sandwichRule ?? existing.sandwichRule,
      disableQuotaProration:
        dto.disableQuotaProration ?? existing.disableQuotaProration,
      leavePolicyRules: dto.leavePolicyRules ?? existing.leavePolicyRules,
      leaveEligibilityRules:
        dto.leaveEligibilityRules ?? existing.leaveEligibilityRules,
      isActive: dto.isActive ?? existing.isActive,
    });
  }

  private touchesDateFields(dto: UpdateLeavePolicyDto): boolean {
    return (
      dto.effectiveFrom !== undefined ||
      dto.effectiveTo !== undefined ||
      dto.carryForwardDate !== undefined
    );
  }

  private touchesConflictFields(dto: UpdateLeavePolicyDto): boolean {
    return (
      dto.leaveTypeId !== undefined ||
      dto.effectiveFrom !== undefined ||
      dto.effectiveTo !== undefined ||
      dto.isActive !== undefined
    );
  }

  private touchesUsageSensitiveFields(dto: UpdateLeavePolicyDto): boolean {
    return (
      dto.leaveTypeId !== undefined ||
      dto.effectiveFrom !== undefined ||
      dto.effectiveTo !== undefined ||
      dto.leavePolicyRules !== undefined ||
      dto.leaveEligibilityRules !== undefined
    );
  }

  private isActivating(
    existing: LeavePolicyDomain,
    dto: UpdateLeavePolicyDto,
  ): boolean {
    return dto.isActive === true && !existing.isActive;
  }

  private isDeactivating(
    existing: LeavePolicyDomain,
    dto: UpdateLeavePolicyDto,
  ): boolean {
    return dto.isActive === false && existing.isActive;
  }

  private shouldSwitchActivePolicy(
    existing: LeavePolicyDomain,
    merged: LeavePolicyDomain,
    dto: UpdateLeavePolicyDto,
  ): boolean {
    if (!merged.isActive) {
      return false;
    }

    if (this.isActivating(existing, dto)) {
      return true;
    }

    return (
      existing.isActive &&
      dto.leaveTypeId !== undefined &&
      dto.leaveTypeId !== existing.leaveTypeId
    );
  }

  private async ensureActivatablePolicy(
    policy: LeavePolicyDomain,
  ): Promise<void> {
    await this.ensureLeaveTypeIsActive(policy.leaveTypeId);
    this.validatePolicyConfigurationForActivation(policy);
    this.ensureWithinEffectivePeriod(policy);
  }

  private async ensureNotLastActivePolicy(
    policy: LeavePolicyDomain,
  ): Promise<void> {
    const policyId = policy.id;
    if (!policyId) {
      throwAppError(ErrorCode.LEAVE_POLICY_NOT_FOUND, 'Leave policy not found');
    }

    const isOnlyActive = await this.leavePolicyRepository.isOnlyActivePolicy({
      leaveTypeId: policy.leaveTypeId,
      policyId,
    });

    if (isOnlyActive) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_LAST_ACTIVE_REQUIRED,
        'At least one leave policy must remain active for this leave type',
        {
          leaveTypeId: policy.leaveTypeId,
          leavePolicyId: policyId,
        },
      );
    }
  }

  private async ensurePolicyChangeDoesNotInvalidateUsage(
    policyId: string,
    merged: LeavePolicyDomain,
    dto: UpdateLeavePolicyDto,
  ): Promise<void> {
    const touchesStructuralFields =
      dto.leaveTypeId !== undefined ||
      dto.effectiveFrom !== undefined ||
      dto.effectiveTo !== undefined ||
      dto.leaveEligibilityRules !== undefined;

    if (touchesStructuralFields) {
      if (await this.leavePolicyRepository.isPolicyInUse(policyId)) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_IN_USE,
          'Leave policy leave type, effective period, or eligibility rules cannot be changed while the policy is referenced by leave applications, balances, or carry-forward records',
          { leavePolicyId: policyId },
        );
      }
    }

    if (dto.leavePolicyRules !== undefined) {
      const hasIncompatibleBalances =
        await this.leavePolicyRepository.hasIncompatibleBalancesForRules(
          policyId,
          merged.leavePolicyRules,
        );

      if (hasIncompatibleBalances) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_HAS_EXISTING_BALANCES,
          'Leave policy rules cannot be reduced below existing balances',
          { leavePolicyId: policyId },
        );
      }
    }
  }

  private async ensureLeaveTypeIsActive(
    leaveTypeId: string,
  ): Promise<{ id: string; isActive: boolean }> {
    const leaveType = await this.leaveTypeService.findById(leaveTypeId);
    if (!leaveType) {
      throwAppError(ErrorCode.LEAVE_TYPE_NOT_FOUND, 'Leave type not found', {
        leaveTypeId,
      });
    }
    if (!leaveType.isActive) {
      throwAppError(ErrorCode.LEAVE_TYPE_INACTIVE, 'Leave type is inactive', {
        leaveTypeId,
      });
    }

    return { id: leaveType.id, isActive: leaveType.isActive };
  }

  private validateEffectiveDatesAndCarryForward(
    fields: LeavePolicyDateFields,
  ): void {
    if (fields.effectiveFrom > fields.effectiveTo) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_INVALID_DATES,
        'effectiveFrom must be <= effectiveTo',
        {
          effectiveFrom: fields.effectiveFrom,
          effectiveTo: fields.effectiveTo,
        },
      );
    }

    if (
      fields.carryForwardDate < fields.effectiveFrom ||
      fields.carryForwardDate > fields.effectiveTo
    ) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_INVALID_CARRY_FORWARD_DATE,
        'carryForwardDate must be within the effective policy period',
        {
          carryForwardDate: fields.carryForwardDate,
          effectiveFrom: fields.effectiveFrom,
          effectiveTo: fields.effectiveTo,
        },
      );
    }
  }

  private validateRuleSemantics(dto: CreateLeavePolicyDto): void {
    this.validateLeavePolicyRules(dto.leavePolicyRules);
    if (dto.leaveEligibilityRules != null) {
      this.validateEligibilityRule(dto.leaveEligibilityRules);
    }
  }

  private validatePolicyConfigurationForActivation(
    policy: LeavePolicyDomain,
  ): void {
    this.validateEffectiveDatesAndCarryForward(policy);
    this.validateLeavePolicyRules(policy.leavePolicyRules);
    if (policy.leaveEligibilityRules != null) {
      this.validateEligibilityRule(policy.leaveEligibilityRules);
    }
  }

  private ensureWithinEffectivePeriod(policy: LeavePolicyDomain): void {
    const today = new Date().toISOString().slice(0, 10);

    if (today < policy.effectiveFrom || today > policy.effectiveTo) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_OUTSIDE_EFFECTIVE_PERIOD,
        'Leave policy cannot be activated outside its effective period',
        {
          effectiveFrom: policy.effectiveFrom,
          effectiveTo: policy.effectiveTo,
          today,
        },
      );
    }
  }

  private validateLeavePolicyRules(rules: LeavePolicyRuleSlabDto[]): void {
    for (const [index, slab] of rules.entries()) {
      if (slab.min_experience_months > slab.max_experience_months) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_INVALID_RULES,
          'min_experience_months must be <= max_experience_months',
          { index, slab },
        );
      }

      if (slab.carry_forward_max > slab.annual_quota) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_INVALID_RULES,
          'carry_forward_max must be <= annual_quota',
          { index, slab },
        );
      }
    }

    const sorted = [...rules].sort(
      (a, b) => a.min_experience_months - b.min_experience_months,
    );

    for (let index = 1; index < sorted.length; index += 1) {
      const previous = sorted[index - 1];
      const current = sorted[index];

      if (current.min_experience_months <= previous.max_experience_months) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_INVALID_RULES,
          'leavePolicyRules experience slabs must not overlap',
          { previous, current },
        );
      }
    }
  }

  private validateEligibilityRule(
    rule: LeaveEligibilityRuleDto | null | undefined,
    path = 'leaveEligibilityRules',
  ): void {
    if (rule == null) {
      return;
    }

    const isGroup = GROUP_OPERATORS.has(rule.operator);
    const isLeaf = LEAF_OPERATORS.has(rule.operator);

    if (!isGroup && !isLeaf) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_INVALID_RULES,
        'eligibility rule operator is invalid',
        { path, operator: rule.operator },
      );
    }

    if (isGroup) {
      if (!rule.rules?.length) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_INVALID_RULES,
          'eligibility rule group must have at least one nested rule',
          { path, operator: rule.operator },
        );
      }

      if (rule.field !== undefined || rule.value !== undefined) {
        throwAppError(
          ErrorCode.LEAVE_POLICY_INVALID_RULES,
          'eligibility rule group must not include field or value',
          { path, operator: rule.operator },
        );
      }

      rule.rules?.forEach((nestedRule, index) => {
        this.validateEligibilityRule(nestedRule, `${path}.rules[${index}]`);
      });
      return;
    }

    if (rule.rules?.length) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_INVALID_RULES,
        'eligibility leaf rule must not include nested rules',
        { path, operator: rule.operator },
      );
    }

    if (!rule.field?.trim()) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_INVALID_RULES,
        'eligibility leaf rule field is required',
        { path, operator: rule.operator },
      );
    }

    if (rule.value === undefined || rule.value === null) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_INVALID_RULES,
        'eligibility leaf rule value is required',
        { path, field: rule.field, operator: rule.operator },
      );
    }

    if (
      (rule.operator === EligibilityOperator.IN ||
        rule.operator === EligibilityOperator.NOT_IN) &&
      !Array.isArray(rule.value)
    ) {
      throwAppError(
        ErrorCode.LEAVE_POLICY_INVALID_RULES,
        'eligibility in/not_in rules require an array value',
        { path, field: rule.field, operator: rule.operator },
      );
    }
  }

  private async ensurePolicyNameIsAvailable(options: {
    leaveTypeId: string;
    name: string;
    excludePolicyId?: string;
  }): Promise<void> {
    const existingPolicy =
      await this.leavePolicyRepository.findByLeaveTypeAndName(options);

    if (existingPolicy) {
      this.logger.warn(
        `Leave policy name conflict leaveTypeId="${options.leaveTypeId}" name="${options.name}" existingId="${existingPolicy.id}"`,
      );
      throwAppError(
        ErrorCode.LEAVE_POLICY_NAME_ALREADY_EXISTS,
        'A leave policy with this leave type and name already exists',
        {
          leaveTypeId: options.leaveTypeId,
          name: options.name,
        },
      );
    }
  }

}
