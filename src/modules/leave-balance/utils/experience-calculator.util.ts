import { UserEntity } from '../../user/infrastructure/entities/user.entity';

const monthsBetween = (from: Date, to: Date): number => {
  const years = to.getFullYear() - from.getFullYear();
  const months = to.getMonth() - from.getMonth();
  const totalMonths = years * 12 + months;

  if (to.getDate() < from.getDate()) {
    return Math.max(0, totalMonths - 1);
  }

  return Math.max(0, totalMonths);
};

export const calculateExperienceMonths = (
  user: UserEntity,
  asOfDate: Date,
): number => {
  if (!user.joiningDate) {
    return 0;
  }

  const joiningDate = new Date(`${user.joiningDate}T00:00:00`);
  if (Number.isNaN(joiningDate.getTime())) {
    return 0;
  }

  return monthsBetween(joiningDate, asOfDate);
};

export const meetsBenefitMinServiceMonths = (
  benefitMinServiceMonths: number | null | undefined,
  user: UserEntity,
  asOfDate: Date,
): boolean => {
  if (benefitMinServiceMonths == null) {
    return true;
  }

  return calculateExperienceMonths(user, asOfDate) >= benefitMinServiceMonths;
};
