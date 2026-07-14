import { LeavePolicyRuleSlabDto } from '../../leave-policy/dto/leave-policy-rules.dto';

export const findMatchingSlab = (
  slabs: LeavePolicyRuleSlabDto[],
  experienceMonths: number,
): LeavePolicyRuleSlabDto | null => {
  const sortedSlabs = [...slabs].sort(
    (a, b) => a.min_experience_months - b.min_experience_months,
  );

  return (
    sortedSlabs.find(
      (slab) =>
        experienceMonths >= slab.min_experience_months &&
        experienceMonths <= slab.max_experience_months,
    ) ?? null
  );
};

export const calculateCarryForwardDays = (
  priorRemainingDays: number | null | undefined,
  carryForwardMax: number,
): number => {
  if (!priorRemainingDays || priorRemainingDays <= 0) {
    return 0;
  }

  return Math.min(priorRemainingDays, carryForwardMax);
};
