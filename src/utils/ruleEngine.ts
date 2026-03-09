import { Timestamp } from 'firebase/firestore';
import type { Rule } from '@/types/rule';
import type { Staff } from '@/types/staff';
import type { GroupTask } from '@/types/task';
import { STAFF_DATE_FIELDS } from '@/types/task';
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
    // Skip disabled rules
    if (rule.isEnabled === false) continue;

    const template = templates.find((t) => t.id === rule.templateId);
    if (!template) {
      console.warn(`[ruleEngine] Rule "${rule.id}" (${rule.name}) skipped: template "${rule.templateId}" not found.`);
      continue;
    }

    if (rule.trigger === 'staff') {
      const targetStaff =
        rule.targetId === 'all' ? staff : staff.filter((s) => s.id === rule.targetId);

      if (targetStaff.length === 0) {
        console.warn(`[ruleEngine] Rule "${rule.id}" (${rule.name}) skipped: no matching staff for targetId "${rule.targetId}".`);
        continue;
      }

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

      if (targetTasks.length === 0) {
        console.warn(`[ruleEngine] Rule "${rule.id}" (${rule.name}) skipped: no matching tasks for targetId "${rule.targetId}".`);
        continue;
      }

      for (const task of targetTasks) {
        // Resolve which staff belong to this task's group
        const groupMembers = staff.filter((s) => s.groupIds.includes(task.staffGroupId));

        if (groupMembers.length === 0) {
          console.warn(`[ruleEngine] Rule "${rule.id}" (${rule.name}), task "${task.id}": no staff members in group "${task.staffGroupId}".`);
          continue;
        }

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

/**
 * Dynamically resolve a date field from a Staff member by field name.
 * Only fields declared in STAFF_DATE_FIELDS are valid; others produce a warning.
 */
function getStaffDateField(member: Staff, field: string): Date | null {
  if (!(STAFF_DATE_FIELDS as readonly string[]).includes(field)) {
    console.warn(`[ruleEngine] Unknown staff date field "${field}". Valid fields: ${STAFF_DATE_FIELDS.join(', ')}.`);
    return null;
  }
  const value = (member as unknown as Record<string, unknown>)[field];
  if (!value) return null;
  // All STAFF_DATE_FIELDS are Firestore Timestamp objects
  return (value as import('firebase/firestore').Timestamp).toDate();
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

/**
 * Build placeholder values for email content substitution.
 *
 * NOTE: `days_until_due` is intentionally omitted — it is computed at send time
 * in `scripts/send-emails.ts` so the value is accurate when the email is delivered.
 * The `{{days_until_due}}` placeholder will remain as a literal in stored queue entries
 * until the cron script replaces it.
 */
function buildStaffPlaceholders(
  member: Staff,
  taskName: string | undefined,
  dueDate: Date,
): Record<string, string> {
  return {
    staff_full_name: member.fullName,
    staff_email: member.email,
    staff_no: String(member.staffNo),
    task_name: taskName ?? '',
    due_date: formatDateDisplay(dueDate),
  };
}
