const roundToNearestHalfDay = (value: number): number =>
  Math.round(value * 2) / 2;

const parseDate = (dateStr: string): Date | null => {
  const date = new Date(`${dateStr}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const countInclusiveMonths = (from: Date, to: Date): number => {
  if (to < from) {
    return 0;
  }

  return (
    to.getMonth() -
    from.getMonth() +
    1 +
    (to.getFullYear() - from.getFullYear()) * 12
  );
};

const subtractOneDay = (date: Date): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() - 1);
  return result;
};

export const calculateSplitSlabQuotaForPeriod = (
  oldQuota: number,
  newQuota: number,
  periodStart: string,
  periodEnd: string,
  transitionDate: string,
  joiningDate?: string,
): number => {
  const start = parseDate(periodStart);
  const end = parseDate(periodEnd);
  const transition = parseDate(transitionDate);

  if (!start || !end || !transition) {
    return roundToNearestHalfDay(oldQuota);
  }

  let effectiveStart = start;
  if (joiningDate) {
    const joinDate = parseDate(joiningDate);
    if (joinDate) {
      if (joinDate > end) {
        return 0;
      }

      if (joinDate > effectiveStart) {
        effectiveStart = joinDate;
      }
    }
  }

  if (transition <= effectiveStart) {
    const months = countInclusiveMonths(effectiveStart, end);
    return roundToNearestHalfDay(newQuota * (months / 12));
  }

  if (transition > end) {
    const months = countInclusiveMonths(effectiveStart, end);
    return roundToNearestHalfDay(oldQuota * (months / 12));
  }

  const dayBeforeTransition = subtractOneDay(transition);

  let oldPortionMonths = 0;
  if (dayBeforeTransition >= effectiveStart) {
    oldPortionMonths = countInclusiveMonths(
      effectiveStart,
      dayBeforeTransition,
    );
  }

  const newPortionMonths = countInclusiveMonths(transition, end);

  const allocated =
    oldQuota * (oldPortionMonths / 12) + newQuota * (newPortionMonths / 12);

  return roundToNearestHalfDay(allocated);
};
