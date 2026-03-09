import { describe, it, expect, vi } from 'vitest';
import type { Staff } from '@/types/staff';
import type { GroupTask } from '@/types/task';
import type { Rule } from '@/types/rule';
import type { EmailTemplate } from '@/types/template';

// Mock firebase/firestore Timestamp before importing ruleEngine
vi.mock('firebase/firestore', () => {
  class MockTimestamp {
    private _date: Date;
    constructor(seconds: number, _nanoseconds: number) {
      this._date = new Date(seconds * 1000);
    }
    static fromDate(date: Date) {
      return new MockTimestamp(Math.floor(date.getTime() / 1000), 0);
    }
    toDate() { return new Date(this._date); }
  }
  return { Timestamp: MockTimestamp };
});

import { evaluateRules } from './ruleEngine';

// ── Factory helpers ────────────────────────────────────────────────────────────

function makeTimestamp(isoDate: string) {
  const date = new Date(isoDate + 'T12:00:00Z');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { Timestamp } = require('firebase/firestore') as any;
  return Timestamp.fromDate(date);
}

function getMockStaff(overrides: Partial<Staff> = {}): Staff {
  return {
    id: 'staff-1',
    fullName: 'Jane Smith',
    email: 'jane@example.com',
    staffNo: 1001,
    groupIds: ['group-1'],
    contactEffectiveDate: makeTimestamp('2025-03-01'),
    createdAt: makeTimestamp('2025-01-01'),
    updatedAt: makeTimestamp('2025-01-01'),
    ...overrides,
  };
}

function getMockRule(overrides: Partial<Rule> = {}): Rule {
  return {
    id: 'rule-1',
    name: 'Test Rule',
    trigger: 'staff',
    targetId: 'all',
    dateField: 'contactEffectiveDate',
    offset: 0,
    unit: 'day',
    templateId: 'tmpl-1',
    isEnabled: true,
    createdAt: makeTimestamp('2025-01-01'),
    updatedAt: makeTimestamp('2025-01-01'),
    ...overrides,
  };
}

function getMockTemplate(overrides: Partial<EmailTemplate> = {}): EmailTemplate {
  return {
    id: 'tmpl-1',
    subject: 'Hi {{staff_full_name}}',
    content: '<p>Your date is {{due_date}}</p>',
    createdAt: makeTimestamp('2025-01-01'),
    updatedAt: makeTimestamp('2025-01-01'),
    ...overrides,
  };
}

function getMockTask(overrides: Partial<GroupTask> = {}): GroupTask {
  return {
    id: 'task-1',
    name: 'Onboarding Review',
    description: '',
    staffGroupId: 'group-1',
    dueType: 'fixed',
    fixDueDate: makeTimestamp('2025-06-15'),
    createdAt: makeTimestamp('2025-01-01'),
    updatedAt: makeTimestamp('2025-01-01'),
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('evaluateRules', () => {
  it('returns empty array when there are no rules', () => {
    const result = evaluateRules({
      rules: [],
      staff: [getMockStaff()],
      tasks: [],
      templates: [getMockTemplate()],
      today: new Date('2025-03-01T12:00:00Z'),
    });
    expect(result).toHaveLength(0);
  });

  it('returns empty array when template is not found', () => {
    const result = evaluateRules({
      rules: [getMockRule({ templateId: 'missing-template' })],
      staff: [getMockStaff()],
      tasks: [],
      templates: [],
      today: new Date('2025-03-01T12:00:00Z'),
    });
    expect(result).toHaveLength(0);
  });

  it('generates an entry for staff trigger on the scheduled day (offset 0)', () => {
    const today = new Date('2025-03-01T10:00:00Z');
    const result = evaluateRules({
      rules: [getMockRule({ offset: 0 })],
      staff: [getMockStaff()], // contactEffectiveDate: 2025-03-01
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(1);
    const { entry, deterministicId } = result[0];
    expect(entry.to).toBe('jane@example.com');
    expect(entry.subject).toBe('Hi Jane Smith');
    expect(entry.status).toBe('pending');
    expect(deterministicId).toContain('rule-1');
  });

  it('does NOT generate an entry when today != scheduledFor', () => {
    const today = new Date('2025-03-05T10:00:00Z'); // 4 days after base, but offset=0
    const result = evaluateRules({
      rules: [getMockRule({ offset: 0 })],
      staff: [getMockStaff()], // contactEffectiveDate: 2025-03-01
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(0);
  });

  it('generates an entry with positive offset', () => {
    const today = new Date('2025-03-08T10:00:00Z'); // 7 days after 2025-03-01
    const result = evaluateRules({
      rules: [getMockRule({ offset: 7, unit: 'day' })],
      staff: [getMockStaff()], // contactEffectiveDate: 2025-03-01
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(1);
  });

  it('generates entries for all staff when targetId = "all"', () => {
    const today = new Date('2025-03-01T10:00:00Z');
    const staff2 = getMockStaff({ id: 'staff-2', fullName: 'Bob Jones', email: 'bob@example.com' });
    const result = evaluateRules({
      rules: [getMockRule({ targetId: 'all', offset: 0 })],
      staff: [getMockStaff(), staff2],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(2);
    const recipients = result.map((r) => r.entry.to);
    expect(recipients).toContain('jane@example.com');
    expect(recipients).toContain('bob@example.com');
  });

  it('only targets specific staff when targetId is set', () => {
    const today = new Date('2025-03-01T10:00:00Z');
    const staff2 = getMockStaff({ id: 'staff-2', fullName: 'Bob Jones', email: 'bob@example.com' });
    const result = evaluateRules({
      rules: [getMockRule({ targetId: 'staff-1', offset: 0 })],
      staff: [getMockStaff(), staff2],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(1);
    expect(result[0].entry.to).toBe('jane@example.com');
  });

  it('generates entry for task trigger with fixed due date', () => {
    // Task dueDate: 2025-06-15, rule offset 0, so scheduled == 2025-06-15
    const today = new Date('2025-06-15T10:00:00Z');
    const result = evaluateRules({
      rules: [getMockRule({ trigger: 'task', targetId: 'all', dateField: 'dueDate', offset: 0 })],
      staff: [getMockStaff()], // groupIds includes 'group-1'
      tasks: [getMockTask()], // staffGroupId: 'group-1', fixDueDate: 2025-06-15
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(1);
    expect(result[0].entry.to).toBe('jane@example.com');
  });

  it('generates deterministic IDs that are stable', () => {
    const today = new Date('2025-03-01T12:00:00Z');
    const result1 = evaluateRules({
      rules: [getMockRule({ offset: 0 })],
      staff: [getMockStaff()],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    const result2 = evaluateRules({
      rules: [getMockRule({ offset: 0 })],
      staff: [getMockStaff()],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result1[0].deterministicId).toBe(result2[0].deterministicId);
  });

  it('skips staff with missing date field', () => {
    const today = new Date('2025-03-01T10:00:00Z');
    const staffNoDate = getMockStaff({ contactEffectiveDate: undefined });
    const result = evaluateRules({
      rules: [getMockRule({ offset: 0 })],
      staff: [staffNoDate],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(0);
  });

  it('skips rules with isEnabled === false', () => {
    const today = new Date('2025-03-01T10:00:00Z');
    const result = evaluateRules({
      rules: [getMockRule({ offset: 0, isEnabled: false })],
      staff: [getMockStaff()],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(0);
  });

  it('does not skip rules when isEnabled is true or undefined (legacy)', () => {
    const today = new Date('2025-03-01T10:00:00Z');
    const withUndefined = evaluateRules({
      rules: [getMockRule({ offset: 0, isEnabled: undefined as unknown as boolean })],
      staff: [getMockStaff()],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    const withTrue = evaluateRules({
      rules: [getMockRule({ offset: 0, isEnabled: true })],
      staff: [getMockStaff()],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(withUndefined).toHaveLength(1);
    expect(withTrue).toHaveLength(1);
  });

  it('skips staff and warns when dateField is unknown', () => {
    const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const today = new Date('2025-03-01T10:00:00Z');
    const result = evaluateRules({
      rules: [getMockRule({ offset: 0, dateField: 'unknownField' })],
      staff: [getMockStaff()],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(0);
    expect(consoleWarnSpy).toHaveBeenCalledWith(expect.stringContaining('Unknown staff date field "unknownField"'));
    consoleWarnSpy.mockRestore();
  });

  it('does NOT include days_until_due in the generated entry (computed at send time)', () => {
    const today = new Date('2025-03-01T10:00:00Z');
    const result = evaluateRules({
      rules: [getMockRule({ offset: 0 })],
      staff: [getMockStaff()],
      tasks: [],
      templates: [getMockTemplate()],
      today,
    });
    expect(result).toHaveLength(1);
    const { entry } = result[0];
    // days_until_due should NOT be baked in at rule evaluation time
    expect(entry.content).not.toContain('days_until_due');
  });
});
