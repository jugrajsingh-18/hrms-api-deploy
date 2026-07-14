export type PolicyYearPeriod = {
  yearLabel: number;
  periodStart: string;
  periodEnd: string;
};

const parseDate = (dateStr: string): Date => new Date(`${dateStr}T00:00:00`);

const formatDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getPolicyPeriodStartMonthDay = (
  effectiveFrom: string,
): { month: number; day: number } => {
  const from = parseDate(effectiveFrom);
  return { month: from.getMonth() + 1, day: from.getDate() };
};

export const getPolicyYearPeriod = (
  effectiveFrom: string,
  yearLabel: number,
): PolicyYearPeriod => {
  const from = parseDate(effectiveFrom);
  const periodStart = new Date(yearLabel, from.getMonth(), from.getDate());
  const periodEnd = new Date(yearLabel + 1, from.getMonth(), from.getDate());
  periodEnd.setDate(periodEnd.getDate() - 1);

  return {
    yearLabel,
    periodStart: formatDate(periodStart),
    periodEnd: formatDate(periodEnd),
  };
};

export const resolveCurrentPolicyYear = (
  effectiveFrom: string,
  asOfDate: Date,
): PolicyYearPeriod => {
  const from = parseDate(effectiveFrom);
  const month = from.getMonth();
  const day = from.getDate();

  let yearLabel = asOfDate.getFullYear();
  const candidateStart = new Date(yearLabel, month, day);

  if (asOfDate < candidateStart) {
    yearLabel -= 1;
  }

  return getPolicyYearPeriod(effectiveFrom, yearLabel);
};

export const resolveUpcomingPolicyYear = (
  effectiveFrom: string,
  asOfDate: Date,
): PolicyYearPeriod => {
  const from = parseDate(effectiveFrom);
  const month = from.getMonth();
  const day = from.getDate();

  let yearLabel = asOfDate.getFullYear();
  const candidateStart = new Date(yearLabel, month, day);

  if (asOfDate >= candidateStart) {
    yearLabel += 1;
  }

  return getPolicyYearPeriod(effectiveFrom, yearLabel);
};

export const assertPolicyCoversPeriod = (
  effectiveFrom: string,
  effectiveTo: string,
  periodStart: string,
  periodEnd: string,
): boolean => {
  return effectiveFrom <= periodEnd && effectiveTo >= periodStart;
};

export const assertPolicyCoversYear = (
  effectiveFrom: string,
  effectiveTo: string,
  year: number,
): boolean => {
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  return assertPolicyCoversPeriod(effectiveFrom, effectiveTo, yearStart, yearEnd);
};
