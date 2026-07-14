export class DateUtils {
  static mapDateToNewYear(originalDate: Date | string, targetYear: number): Date {
    
    const parsedDate = new Date(originalDate);

    const month = parsedDate.getUTCMonth();
    const day = parsedDate.getUTCDate();
    
    if (month === 1 && day === 29) {
      const isLeapYear = (targetYear % 4 === 0 && targetYear % 100 !== 0) || (targetYear % 400 === 0);
      
      if (!isLeapYear) {
        return new Date(Date.UTC(targetYear, 1, 28));
      }
    }
    
    return new Date(Date.UTC(targetYear, month, day));
  }
}