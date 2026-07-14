import { Injectable } from '@nestjs/common';

const isWeekend = (date: Date): boolean => {
  const day = date.getDay();
  return day === 0 || day === 6;
};

const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

const formatDate = (date: Date): string => date.toISOString().slice(0, 10);

@Injectable()
export class LeaveDayCalculationService {
  async calculate(input: {
    fromDate: string;
    toDate: string;
    isHalfDay: boolean;
    sandwichRule: boolean;
    holidayDates?: string[];
  }): Promise<number> {
    if (input.isHalfDay) {
      return 0.5;
    }

    const holidays = new Set(input.holidayDates ?? []);
    const from = toDate(input.fromDate);
    const to = toDate(input.toDate);

    let days = 0;
    const cursor = new Date(from);

    while (cursor <= to) {
      const key = formatDate(cursor);
      const weekend = isWeekend(cursor);
      const holiday = holidays.has(key);

      if (!weekend && !holiday) {
        days += 1;
      } else if (input.sandwichRule) {
        days += 1;
      }

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return Math.round(days * 10) / 10;
  }
}
