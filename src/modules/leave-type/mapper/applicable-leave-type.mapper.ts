import { LeaveEligibilityRuleDto } from '../../leave-policy/dto/leave-policy-rules.dto';
import { LeavePolicyEntity } from '../../leave-policy/infrastructure/entities/leave-policy.entity';
import { LeaveTypeEntity } from '../infrastructure/entities/leave-type.entity';
import {
  ApplicableLeavePolicyDto,
  ApplicableLeaveTypeResponseDto,
  LeaveQuotaRuleDto,
} from '../dto/applicable-leave-type-response.dto';

export class ApplicableLeaveTypeMapper {
  static toPolicyResponse(
    policy: LeavePolicyEntity,
    quotaDays: number,
  ): ApplicableLeavePolicyDto {
    const leaveQuotaRule: LeaveQuotaRuleDto = {
      allocationType: 'YEARLY',
      days: quotaDays,
    };

    return {
      policyId: policy.id,
      policyName: policy.name,
      isPaid: policy.isPaid,
      isHalfDayAllowed: policy.isHalfDayAllowed,
      requiresDocument: policy.requiresDocument,
      sandwichRule: policy.sandwichRule,
      disableQuotaProration: policy.disableQuotaProration,
      effectiveFrom: policy.effectiveFrom,
      effectiveTo: policy.effectiveTo,
      leaveQuotaRule,
      leaveEligibilityRule:
        (policy.leaveEligibilityRules as LeaveEligibilityRuleDto | null) ?? null,
    };
  }

  static toResponse(
    leaveType: LeaveTypeEntity,
    applicablePolicies: ApplicableLeavePolicyDto[],
  ): ApplicableLeaveTypeResponseDto {
    return {
      leaveTypeId: leaveType.id,
      name: leaveType.name,
      code: leaveType.code,
      colorHex: leaveType.colorHex ?? undefined,
      isActive: leaveType.isActive,
      applicablePolicies,
    };
  }
}
