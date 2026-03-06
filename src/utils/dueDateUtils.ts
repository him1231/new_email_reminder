import type { OffsetUnit } from '@/types/task';

/**
 * Calculate a due date by applying an offset to a base date.
 *
 * @param baseDate - The reference date (e.g. contactEffectiveDate)
 * @param offset   - Number of units to add (can be negative)
 * @param unit     - 'day' | 'week' | 'month' | 'year'
 * @returns        - The calculated due date
 *
 * @example
 * // 1 day after 2025-12-31 → 2026-01-01
 * calculateDependDueDate(new Date('2025-12-31'), 1, 'day')
 *
 * @example
 * // 1 week before 2026-01-07 → 2025-12-31
 * calculateDependDueDate(new Date('2026-01-07'), -1, 'week')
 */
export function calculateDependDueDate(baseDate: Date, offset: number, unit: OffsetUnit): Date {
  const result = new Date(baseDate);

  switch (unit) {
    case 'day':
      result.setDate(result.getDate() + offset);
      break;
    case 'week':
      result.setDate(result.getDate() + offset * 7);
      break;
    case 'month':
      result.setMonth(result.getMonth() + offset);
      break;
    case 'year':
      result.setFullYear(result.getFullYear() + offset);
      break;
  }

  return result;
}

/**
 * Format a Date as YYYY-MM-DD for display and form inputs.
 */
export function formatDateISO(date: Date): string {
  return date.toISOString().split('T')[0];
}

/**
 * Format a Date for human-readable display (e.g. "1 Mar 2026").
 */
export function formatDateDisplay(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
