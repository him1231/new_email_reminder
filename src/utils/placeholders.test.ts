import { describe, it, expect } from 'vitest';
import { replacePlaceholders, replacePlaceholdersWithSamples, PLACEHOLDERS } from './placeholders';

describe('PLACEHOLDERS', () => {
  it('has at least 6 entries', () => {
    expect(PLACEHOLDERS.length).toBeGreaterThanOrEqual(6);
  });

  it('each entry has key, label, sampleValue', () => {
    for (const p of PLACEHOLDERS) {
      expect(p.key).toBeTruthy();
      expect(p.label).toBeTruthy();
      expect(p.sampleValue).toBeTruthy();
    }
  });

  it('keys use {{double_braces}} format', () => {
    for (const p of PLACEHOLDERS) {
      expect(p.key).toMatch(/^\{\{[a-z_]+\}\}$/);
    }
  });
});

describe('replacePlaceholdersWithSamples', () => {
  it('replaces a single placeholder', () => {
    const result = replacePlaceholdersWithSamples('Hello {{staff_full_name}}');
    expect(result).toBe('Hello Jane Smith');
  });

  it('replaces multiple placeholders in one string', () => {
    const result = replacePlaceholdersWithSamples('Hi {{staff_full_name}}, due on {{due_date}}');
    expect(result).toContain('Jane Smith');
    expect(result).toContain('1 Apr 2026');
  });

  it('leaves unknown placeholders unchanged', () => {
    const result = replacePlaceholdersWithSamples('{{unknown_field}}');
    expect(result).toBe('{{unknown_field}}');
  });

  it('returns same string when no placeholders present', () => {
    const result = replacePlaceholdersWithSamples('No placeholders here');
    expect(result).toBe('No placeholders here');
  });

  it('replaces the same placeholder multiple times', () => {
    const result = replacePlaceholdersWithSamples('{{staff_full_name}} and {{staff_full_name}}');
    expect(result).toBe('Jane Smith and Jane Smith');
  });
});

describe('replacePlaceholders', () => {
  it('replaces a value by key', () => {
    const result = replacePlaceholders('Hello {{staff_full_name}}', {
      staff_full_name: 'Alice',
    });
    expect(result).toBe('Hello Alice');
  });

  it('replaces multiple different placeholders', () => {
    const result = replacePlaceholders('{{task_name}} due {{due_date}}', {
      task_name: 'Onboarding',
      due_date: '15 Jan 2026',
    });
    expect(result).toBe('Onboarding due 15 Jan 2026');
  });

  it('leaves unreferenced placeholders unchanged', () => {
    const result = replacePlaceholders('{{staff_full_name}} {{unknown}}', {
      staff_full_name: 'Bob',
    });
    expect(result).toBe('Bob {{unknown}}');
  });

  it('handles empty values map', () => {
    const result = replacePlaceholders('{{staff_full_name}}', {});
    expect(result).toBe('{{staff_full_name}}');
  });
});
