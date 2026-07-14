import { CreateLeavePolicyDto } from '../dto/create-leave-policy.dto';
import { LeavePolicyResponseDto } from '../dto/leave-policy-response.dto';
import { UpdateLeavePolicyDto } from '../dto/update-leave-policy.dto';
import { LeavePolicyDomain } from '../domain/leave-policy.domain';
import { LeavePolicyEntity } from '../infrastructure/entities/leave-policy.entity';
import {
  LeaveEligibilityRuleDto,
  LeavePolicyRuleSlabDto,
} from '../dto/leave-policy-rules.dto';

export class LeavePolicyMapper {
  static fromDto(dto: CreateLeavePolicyDto): LeavePolicyDomain {
    return new LeavePolicyDomain({
      leaveTypeId: dto.leaveTypeId,
      name: dto.name,
      effectiveFrom: dto.effectiveFrom,
      effectiveTo: dto.effectiveTo,
      carryForwardDate: dto.carryForwardDate,
      isPaid: dto.isPaid,
      isHalfDayAllowed: dto.isHalfDayAllowed,
      requiresDocument: dto.requiresDocument,
      minNoticeDays: dto.minNoticeDays,
      benefitMinServiceMonths: dto.benefitMinServiceMonths ?? null,
      sandwichRule: dto.sandwichRule,
      disableQuotaProration: dto.disableQuotaProration,
      leavePolicyRules: dto.leavePolicyRules,
      leaveEligibilityRules: dto.leaveEligibilityRules ?? null,
      isActive: dto.isActive ?? true,
    });
  }

  static toDomain(entity: LeavePolicyEntity): LeavePolicyDomain {
    return new LeavePolicyDomain({
      id: entity.id,
      leaveTypeId: entity.leaveTypeId,
      name: entity.name,
      effectiveFrom: entity.effectiveFrom,
      effectiveTo: entity.effectiveTo,
      carryForwardDate: entity.carryForwardDate,
      isPaid: entity.isPaid,
      isHalfDayAllowed: entity.isHalfDayAllowed,
      requiresDocument: entity.requiresDocument,
      minNoticeDays: entity.minNoticeDays,
      benefitMinServiceMonths: entity.benefitMinServiceMonths ?? null,
      sandwichRule: entity.sandwichRule,
      disableQuotaProration: entity.disableQuotaProration,
      leavePolicyRules: entity.leavePolicyRules ?? [],
      leaveEligibilityRules: entity.leaveEligibilityRules ?? null,
      isActive: entity.isActive,
      leaveType: entity.leaveType
        ? {
            id: entity.leaveType.id,
            name: entity.leaveType.name,
            code: entity.leaveType.code,
            colorHex: entity.leaveType.colorHex,
            isActive: entity.leaveType.isActive,
          }
        : undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt ?? undefined,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      deletedBy: entity.deletedBy,
    });
  }

  static toEntity(domain: LeavePolicyDomain): LeavePolicyEntity {
    const entity = new LeavePolicyEntity();
    entity.id = domain.id ?? entity.id;
    entity.leaveTypeId = domain.leaveTypeId;
    entity.name = domain.name;
    entity.effectiveFrom = domain.effectiveFrom;
    entity.effectiveTo = domain.effectiveTo;
    entity.carryForwardDate = domain.carryForwardDate;
    entity.isPaid = domain.isPaid;
    entity.isHalfDayAllowed = domain.isHalfDayAllowed;
    entity.requiresDocument = domain.requiresDocument;
    entity.minNoticeDays = domain.minNoticeDays;
    entity.benefitMinServiceMonths = domain.benefitMinServiceMonths ?? null;
    entity.sandwichRule = domain.sandwichRule;
    entity.disableQuotaProration = domain.disableQuotaProration;
    entity.leavePolicyRules = domain.leavePolicyRules;
    entity.leaveEligibilityRules = domain.leaveEligibilityRules ?? null;
    entity.isActive = domain.isActive;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    entity.deletedBy = domain.deletedBy;
    return entity;
  }

  static toUpdateEntity(
    dto: UpdateLeavePolicyDto,
    updatedBy?: string,
  ): Partial<LeavePolicyEntity> {
    const entity: Partial<LeavePolicyEntity> = {};

    if (dto.leaveTypeId !== undefined) entity.leaveTypeId = dto.leaveTypeId;
    if (dto.name !== undefined) entity.name = dto.name;
    if (dto.effectiveFrom !== undefined)
      entity.effectiveFrom = dto.effectiveFrom;
    if (dto.effectiveTo !== undefined) entity.effectiveTo = dto.effectiveTo;
    if (dto.carryForwardDate !== undefined) {
      entity.carryForwardDate = dto.carryForwardDate;
    }
    if (dto.isPaid !== undefined) entity.isPaid = dto.isPaid;
    if (dto.isHalfDayAllowed !== undefined) {
      entity.isHalfDayAllowed = dto.isHalfDayAllowed;
    }
    if (dto.requiresDocument !== undefined) {
      entity.requiresDocument = dto.requiresDocument;
    }
    if (dto.minNoticeDays !== undefined)
      entity.minNoticeDays = dto.minNoticeDays;
    if (dto.benefitMinServiceMonths !== undefined) {
      entity.benefitMinServiceMonths = dto.benefitMinServiceMonths;
    }
    if (dto.sandwichRule !== undefined) entity.sandwichRule = dto.sandwichRule;
    if (dto.disableQuotaProration !== undefined) {
      entity.disableQuotaProration = dto.disableQuotaProration;
    }
    if (dto.leavePolicyRules !== undefined) {
      entity.leavePolicyRules = dto.leavePolicyRules;
    }
    if (dto.leaveEligibilityRules !== undefined) {
      entity.leaveEligibilityRules = dto.leaveEligibilityRules;
    }
    if (dto.isActive !== undefined) entity.isActive = dto.isActive;
    if (updatedBy !== undefined) entity.updatedBy = updatedBy;
    entity.updatedAt = new Date();

    return entity;
  }

  static toStatusUpdateEntity(
    isActive: boolean,
    updatedBy?: string,
  ): Partial<LeavePolicyEntity> {
    return {
      isActive,
      updatedBy,
      updatedAt: new Date(),
    };
  }

  static toResponse(domain: LeavePolicyDomain): LeavePolicyResponseDto {
    return {
      id: domain.id ?? '',
      leaveTypeId: domain.leaveTypeId,
      name: domain.name,
      effectiveFrom: domain.effectiveFrom,
      effectiveTo: domain.effectiveTo,
      carryForwardDate: domain.carryForwardDate,
      isPaid: domain.isPaid,
      isHalfDayAllowed: domain.isHalfDayAllowed,
      sandwichRule: domain.sandwichRule,
      disableQuotaProration: domain.disableQuotaProration,
      requiresDocument: domain.requiresDocument,
      minNoticeDays: domain.minNoticeDays,
      benefitMinServiceMonths: domain.benefitMinServiceMonths ?? null,
      ruleLogic: null,
      leavePolicyRules: domain.leavePolicyRules as LeavePolicyRuleSlabDto[],
      leaveEligibilityRules:
        (domain.leaveEligibilityRules as LeaveEligibilityRuleDto | null) ??
        null,
      isActive: domain.isActive,
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt,
      leaveType: domain.leaveType
        ? {
            id: domain.leaveType.id,
            name: domain.leaveType.name,
            code: domain.leaveType.code,
            colorHex: domain.leaveType.colorHex ?? undefined,
            isActive: domain.leaveType.isActive,
          }
        : undefined,
      createdBy: domain.createdBy,
      updatedBy: domain.updatedBy,
    };
  }
}
