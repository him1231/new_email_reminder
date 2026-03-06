import { Timestamp } from 'firebase/firestore';
import type { Rule } from '@/types/rule';
import type { Staff } from '@/types/staff';
import type { GroupTask } from '@/types/task';
import type { EmailTemplate } from '@/types/template';
import type { EmailQueueEntry, EmailStatus } from '@/types/emailQueue';
import { calculateDependDueDate, formatDateDisplay, formatDateISO } from './dueDateUtils';
import { replacePlaceholders } from './placeholders';

export interface RuleEngineInput {
  rules: Rule[];
  staff: Staff[];
  tasks: GroupTask[];
  templates: EmailTemplate[];
  today: Date;
}

/**
 * Evaluate all rules and return a list of email queue entries that should exist.
 *
 * This is a pure function — no Firestore calls. All inputs are plain objects.
 * The caller is responsible for writing results to Firestore (with idempotent doc IDs).
 */
export function evaluateRules(input: RuleEngineInput): Array<{
  entry: Omit<EmailQueueEntry, 'id'>;
  deterministicId: string;
}> {
  const { rules, staff, tasks, templates, today } = input;
  const results: Array<{ entry: Omit<EmailQueueEntry, 'id'>; deterministicId: string }> = [];

  for (const rule of rules) {
    const template = templates.find((t) => t.id === rule.templateId);
    if (!template) continue;

    if (rule.trigger === 'staff') {
      const targetStaff =
        rule.targetId === 'all' ? staff : staff.filter((s) => s.id === rule.targetId);

      for (const member of targetStaff) {
        const baseDate = getStaffDateField(member, rule.dateField);
        if (!baseDate) continue;

        const scheduledFor = calculateDependDueDate(baseDate, rule.offset, rule.unit);
        if (!isSameDay(scheduledFor, today)) continue;

        const placeholderValues = buildStaffPlaceholders(member, undefined, scheduledFor);
        const subject = replacePlaceholders(template.subject, placeholderValues);
        const content = replacePlaceholders(template.content, placeholderValues);

        const deterministicId = makeDeterministicId(rule.id, member.email, scheduledFor);
        results.push({
          deterministicId,
          entry: {
            status: 'pending' as EmailStatus,
            to: member.email,
            subject,
            content,
            scheduledFor: Timestamp.fromDate(scheduledFor),
            ruleId: rule.id,
            templateId: rule.templateId,
            cc: rule.cc,
            bcc: rule.bcc,
          },
        });
      }
    } else if (rule.trigger === 'task') {
      const targetTasks =
        rule.targetId === 'all' ? tasks : tasks.filter((t) => t.id === rule.targetId);

      for (const task of targetTasks) {
        // Resolve which staff belong to this task's group
        const groupMembers = staff.filter((s) => s.groupIds.includes(task.staffGroupId));

        for (const member of groupMembers) {
          const taskDueDate = resolveTaskDueDate(task, member);
          if (!taskDueDate) continue;

          const scheduledFor = calculateDependDueDate(taskDueDate, rule.offset, rule.unit);
          if (!isSameDay(scheduledFor, today)) continue;

          const placeholderValues = buildStaffPlaceholders(member, task.name, taskDueDate);
          const subject = replacePlaceholders(template.subject, placeholderValues);
          const content = replacePlaceholders(template.content, placeholderValues);

          const deterministicId = makeDeterministicId(
            rule.id,
            member.email + '-' + task.id,
            scheduledFor
          );
          results.push({
            deterministicId,
            entry: {
              status: 'pending' as EmailStatus,
              to: member.email,
              subject,
              content,
              scheduledFor: Timestamp.fromDate(scheduledFor),
              ruleId: rule.id,
              templateId: rule.templateId,
              cc: rule.cc,
              bcc: rule.bcc,
            },
          });
        }
      }
    }
  }

  return results;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function getStaffDateField(member: Staff, field: string): Date | null {
  if (field === 'contactEffectiveDate' && member.contactEffectiveDate) {
    return member.contactEffectiveDate.toDate();
  }
  return null;
}

function resolveTaskDueDate(task: GroupTask, member: Staff): Date | null {
  if (task.dueType === 'fixed' && task.fixDueDate) {
    return task.fixDueDate.toDate();
  }
  if (task.dueType === 'depend' && task.staffField && task.offset !== undefined && task.unit) {
    const base = getStaffDateField(member, task.staffField);
    if (!base) return null;
    return calculateDependDueDate(base, task.offset, task.unit);
  }
  return null;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function makeDeterministicId(ruleId: string, recipientKey: string, date: Date): string {
  return `${ruleId}__${recipientKey}__${formatDateISO(date)}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function buildStaffPlaceholders(
  member: Staff,
  taskName: string | undefined,
  dueDate: Date
): Record<string, string> {
  const daysUntilDue = Math.round(
    (dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  return {
    staff_full_name: member.fullName,
    staff_email: member.email,
    staff_no: String(member.staffNo),
    task_name: taskName ?? '',
    due_date: formatDateDisplay(dueDate),
    days_until_due: String(daysUntilDue),
  };
}
