import {
  EligibilityGroupOperator,
  EligibilityOperator,
  LeaveEligibilityRuleDto,
} from '../../leave-policy/dto/leave-policy-rules.dto';
import { UserEntity } from '../../user/infrastructure/entities/user.entity';
import { calculateExperienceMonths } from './experience-calculator.util';

type EligibilityUserContext = Record<string, unknown>;

const GROUP_OPERATORS = new Set<string>(
  Object.values(EligibilityGroupOperator),
);
const LEAF_OPERATORS = new Set<string>(Object.values(EligibilityOperator));

const FIELD_ALIASES: Record<string, string> = {
  department: 'departmentId',
  department_id: 'departmentId',
  designation: 'designationId',
  designation_id: 'designationId',
  employment_type: 'employmentType',
  employment_status: 'employmentStatus',
  joining_date: 'joiningDate',
  probation_end_date: 'probationEndDate',
  confirmation_date: 'confirmationDate',
  work_location: 'workLocation',
  location: 'workLocation',
  manager_id: 'managerId',
  is_super_admin: 'isSuperAdmin',
  source_of_hire: 'sourceOfHire',
  marital_status: 'maritalStatus',
  tenure_months: 'tenureMonths',
  tenureMonths: 'tenureMonths',
};

const normalizeField = (field: string): string =>
  FIELD_ALIASES[field] ?? field;

const toComparable = (value: unknown): string | number | undefined => {
  if (value === null || value === undefined) {
    return undefined;
  }

  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }

  return String(value);
};

const buildUserContext = (user: UserEntity): EligibilityUserContext => {
  const asOfDate = new Date();
  const tenureMonths = calculateExperienceMonths(user, asOfDate);

  return {
    gender: user.gender,
    departmentId: user.departmentId,
    designationId: user.designationId,
    employmentType: user.employmentType,
    employmentStatus: user.employmentStatus,
    joiningDate: user.joiningDate,
    probationEndDate: user.probationEndDate,
    confirmationDate: user.confirmationDate,
    managerId: user.managerId,
    isSuperAdmin: user.isSuperAdmin,
    sourceOfHire: user.sourceOfHire,
    workLocation: user.workLocation,
    maritalStatus: user.maritalStatus,
    tenureMonths,
  };
};

const evaluateLeaf = (
  rule: LeaveEligibilityRuleDto,
  context: EligibilityUserContext,
): boolean => {
  const field = rule.field;
  if (!field) {
    return false;
  }

  const contextKey = normalizeField(field);
  const actual = toComparable(context[contextKey]);
  const expected = rule.value;

  switch (rule.operator) {
    case EligibilityOperator.EQ:
      return actual === toComparable(expected);
    case EligibilityOperator.NEQ:
      return actual !== toComparable(expected);
    case EligibilityOperator.IN:
      return (
        Array.isArray(expected) &&
        expected.map(toComparable).includes(actual as string | number)
      );
    case EligibilityOperator.NOT_IN:
      return (
        Array.isArray(expected) &&
        !expected.map(toComparable).includes(actual as string | number)
      );
    case EligibilityOperator.GTE: {
      const actualComparable = toComparable(actual);
      const expectedComparable = toComparable(expected);
      if (
        typeof actualComparable === 'number' &&
        typeof expectedComparable === 'number'
      ) {
        return actualComparable >= expectedComparable;
      }
      if (
        typeof actualComparable === 'string' &&
        typeof expectedComparable === 'string'
      ) {
        return actualComparable >= expectedComparable;
      }
      return false;
    }
    case EligibilityOperator.LTE: {
      const actualComparable = toComparable(actual);
      const expectedComparable = toComparable(expected);
      if (
        typeof actualComparable === 'number' &&
        typeof expectedComparable === 'number'
      ) {
        return actualComparable <= expectedComparable;
      }
      if (
        typeof actualComparable === 'string' &&
        typeof expectedComparable === 'string'
      ) {
        return actualComparable <= expectedComparable;
      }
      return false;
    }
    default:
      return false;
  }
};

const evaluateRule = (
  rule: LeaveEligibilityRuleDto | null | undefined,
  context: EligibilityUserContext,
): boolean => {
  if (!rule) {
    return true;
  }

  if (GROUP_OPERATORS.has(rule.operator)) {
    const nestedRules = rule.rules ?? [];
    if (rule.operator === EligibilityGroupOperator.AND) {
      return nestedRules.every((nested) => evaluateRule(nested, context));
    }

    return nestedRules.some((nested) => evaluateRule(nested, context));
  }

  if (LEAF_OPERATORS.has(rule.operator)) {
    return evaluateLeaf(rule, context);
  }

  return false;
};

export class EligibilityEvaluator {
  static evaluate(
    rule: LeaveEligibilityRuleDto | null | undefined,
    user: UserEntity,
  ): boolean {
    return evaluateRule(rule, buildUserContext(user));
  }
}
