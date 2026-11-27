const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Validates calendar correctness and plausible DOB year range (1900 to current year).
 */
export function isValidCalendarDate(day: number, month: number, year: number): boolean {
  const maxYear = new Date().getFullYear();
  if (
    !Number.isInteger(day) ||
    !Number.isInteger(month) ||
    !Number.isInteger(year) ||
    year < 1900 ||
    year > maxYear ||
    month < 1 ||
    month > 12 ||
    day < 1
  ) {
    return false;
  }

  const baseDays = DAYS_IN_MONTH[month - 1] ?? 0;
  const maxDays = month === 2 && isLeapYear(year) ? 29 : baseDays;
  return day <= maxDays;
}
