const roundToNearestHalfDay = (value: number): number =>
  Math.round(value * 2) / 2;

const parseJoiningDate = (joiningDate: string): Date | null => {
  const joinDate = new Date(`${joiningDate}T00:00:00`);
  return Number.isNaN(joinDate.getTime()) ? null : joinDate;
};

export const calculateProratedQuotaForPeriod = (
  annualQuota: number,
  periodStart: string,
  periodEnd: string,
  joiningDate?: string,
): number => {
  if (!joiningDate) {
    return annualQuota;
  }

  const joinDate = parseJoiningDate(joiningDate);
  if (!joinDate) {
    return annualQuota;
  }

  const start = new Date(`${periodStart}T00:00:00`);
  const end = new Date(`${periodEnd}T00:00:00`);

  if (joinDate <= start) {
    return annualQuota;
  }

  if (joinDate > end) {
    return 0;
  }

  const monthsRemaining =
    end.getMonth() -
    joinDate.getMonth() +
    1 +
    (end.getFullYear() - joinDate.getFullYear()) * 12;

  const prorated = annualQuota * (monthsRemaining / 12);
  return roundToNearestHalfDay(prorated);
};

export const calculateProratedQuota = (
  annualQuota: number,
  year: number,
  joiningDate?: string,
): number => {
  const periodStart = `${year}-01-01`;
  const periodEnd = `${year}-12-31`;
  return calculateProratedQuotaForPeriod(
    annualQuota,
    periodStart,
    periodEnd,
    joiningDate,
  );
};
