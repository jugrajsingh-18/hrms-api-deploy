import {
  LeaveEligibilityRuleDto,
  LeavePolicyRuleSlabDto,
} from '../dto/leave-policy-rules.dto';

export type LeavePolicyLeaveTypeSnapshot = {
  id: string;
  name: string;
  code: string;
  colorHex?: string | null;
  isActive: boolean;
};

export type LeavePolicyDomainProps = {
  id?: string;
  leaveTypeId: string;
  name: string;
  effectiveFrom: string;
  effectiveTo: string;
  carryForwardDate: string;
  isPaid: boolean;
  isHalfDayAllowed: boolean;
  requiresDocument: boolean;
  minNoticeDays: number;
  benefitMinServiceMonths?: number | null;
  sandwichRule: boolean;
  disableQuotaProration: boolean;
  leavePolicyRules: LeavePolicyRuleSlabDto[];
  leaveEligibilityRules?: LeaveEligibilityRuleDto | null;
  isActive: boolean;
  leaveType?: LeavePolicyLeaveTypeSnapshot;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
};

export class LeavePolicyDomain {
  id?: string;
  leaveTypeId: string;
  name: string;
  effectiveFrom: string;
  effectiveTo: string;
  carryForwardDate: string;
  isPaid: boolean;
  isHalfDayAllowed: boolean;
  requiresDocument: boolean;
  minNoticeDays: number;
  benefitMinServiceMonths?: number | null;
  sandwichRule: boolean;
  disableQuotaProration: boolean;
  leavePolicyRules: LeavePolicyRuleSlabDto[];
  leaveEligibilityRules?: LeaveEligibilityRuleDto | null;
  isActive: boolean;
  leaveType?: LeavePolicyLeaveTypeSnapshot;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;

  constructor(props: LeavePolicyDomainProps) {
    this.id = props.id;
    this.leaveTypeId = props.leaveTypeId;
    this.name = props.name;
    this.effectiveFrom = props.effectiveFrom;
    this.effectiveTo = props.effectiveTo;
    this.carryForwardDate = props.carryForwardDate;
    this.isPaid = props.isPaid;
    this.isHalfDayAllowed = props.isHalfDayAllowed;
    this.requiresDocument = props.requiresDocument;
    this.minNoticeDays = props.minNoticeDays;
    this.benefitMinServiceMonths = props.benefitMinServiceMonths ?? null;
    this.sandwichRule = props.sandwichRule;
    this.disableQuotaProration = props.disableQuotaProration;
    this.leavePolicyRules = props.leavePolicyRules;
    this.leaveEligibilityRules = props.leaveEligibilityRules ?? null;
    this.isActive = props.isActive;
    this.leaveType = props.leaveType;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.createdBy = props.createdBy;
    this.updatedBy = props.updatedBy;
    this.deletedBy = props.deletedBy;
  }
}
