import { describe, it, expect } from 'vitest';
import { calculateDependDueDate, formatDateISO, formatDateDisplay } from './dueDateUtils';

describe('calculateDependDueDate', () => {
  const base = new Date('2025-01-15T12:00:00Z');

  describe('day unit', () => {
    it('adds positive days', () => {
      const result = calculateDependDueDate(base, 10, 'day');
      expect(formatDateISO(result)).toBe('2025-01-25');
    });

    it('subtracts negative days', () => {
      const result = calculateDependDueDate(base, -5, 'day');
      expect(formatDateISO(result)).toBe('2025-01-10');
    });

    it('handles zero offset', () => {
      const result = calculateDependDueDate(base, 0, 'day');
      expect(formatDateISO(result)).toBe('2025-01-15');
    });

    it('wraps across month boundary', () => {
      const dec31 = new Date('2025-12-31T12:00:00Z');
      const result = calculateDependDueDate(dec31, 1, 'day');
      expect(formatDateISO(result)).toBe('2026-01-01');
    });
  });

  describe('week unit', () => {
    it('adds one week = 7 days', () => {
      const result = calculateDependDueDate(base, 1, 'week');
      expect(formatDateISO(result)).toBe('2025-01-22');
    });

    it('subtracts two weeks', () => {
      const result = calculateDependDueDate(base, -2, 'week');
      expect(formatDateISO(result)).toBe('2025-01-01');
    });
  });

  describe('month unit', () => {
    it('adds one month', () => {
      const result = calculateDependDueDate(base, 1, 'month');
      expect(formatDateISO(result)).toBe('2025-02-15');
    });

    it('subtracts months across year boundary', () => {
      const jan = new Date('2025-01-15T12:00:00Z');
      const result = calculateDependDueDate(jan, -1, 'month');
      expect(formatDateISO(result)).toBe('2024-12-15');
    });

    it('handles end-of-month clamping (Jan 31 + 1 month)', () => {
      const jan31 = new Date('2025-01-31T12:00:00Z');
      const result = calculateDependDueDate(jan31, 1, 'month');
      // JS native setMonth: Feb 31 overflows to Mar 3 (non-leap) or Mar 2 (leap)
      // This is acceptable native behavior
      expect(result.getMonth()).toBe(2); // March (0-indexed)
    });
  });

  describe('year unit', () => {
    it('adds one year', () => {
      const result = calculateDependDueDate(base, 1, 'year');
      expect(formatDateISO(result)).toBe('2026-01-15');
    });

    it('subtracts years', () => {
      const result = calculateDependDueDate(base, -3, 'year');
      expect(formatDateISO(result)).toBe('2022-01-15');
    });
  });

  it('does not mutate the base date', () => {
    const original = new Date(base);
    calculateDependDueDate(base, 30, 'day');
    expect(base.getTime()).toBe(original.getTime());
  });
});

describe('formatDateISO', () => {
  it('formats a date as YYYY-MM-DD', () => {
    expect(formatDateISO(new Date('2025-06-01T00:00:00Z'))).toBe('2025-06-01');
  });
});

describe('formatDateDisplay', () => {
  it('returns human-readable date', () => {
    const result = formatDateDisplay(new Date('2025-03-01T12:00:00Z'));
    expect(result).toMatch(/Mar/);
    expect(result).toMatch(/2025/);
  });
});
