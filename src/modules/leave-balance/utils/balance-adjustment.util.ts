export const roundLeaveDays = (value: number): number =>
  Math.round(value * 10) / 10;

export function computeRemainingDays(input: {
  allocatedDays: number;
  carryForwardDays: number;
  usedDays: number;
}): number {
  return roundLeaveDays(
    input.allocatedDays + input.carryForwardDays - input.usedDays,
  );
}
