/**
 * Template placeholder definitions.
 *
 * KEY FORMAT NOTE:
 * - `PLACEHOLDERS[].key` stores the full `{{key}}` format for display/insertion.
 * - `replacePlaceholders()` receives a map keyed by BARE names (without `{{` `}}`),
 *   e.g. `{ staff_full_name: 'Jane Smith' }`, and wraps them when matching.
 * - `VALID_PLACEHOLDER_KEYS` is a Set of bare names, used for validation.
 *
 * Each placeholder has:
 * - key:        The full `{{key}}` string inserted into subject/content
 * - label:      Human-readable label shown on the placeholder button
 * - sampleValue: Value used in the live template preview
 *
 * NOTE: `{{days_until_due}}` is intentionally NOT replaced during queue generation.
 * It is resolved at email-send time in `scripts/send-emails.ts` using `scheduledFor`.
 */

export interface PlaceholderDef {
  key: string;
  label: string;
  sampleValue: string;
}

export const PLACEHOLDERS: PlaceholderDef[] = [
  { key: '{{staff_full_name}}', label: 'Staff Full Name', sampleValue: 'Jane Smith' },
  { key: '{{staff_email}}', label: 'Staff Email', sampleValue: 'jane.smith@example.com' },
  { key: '{{staff_no}}', label: 'Staff No.', sampleValue: '10042' },
  { key: '{{task_name}}', label: 'Task Name', sampleValue: 'Onboarding Review' },
  { key: '{{due_date}}', label: 'Due Date', sampleValue: '1 Apr 2026' },
  { key: '{{days_until_due}}', label: 'Days Until Due', sampleValue: '7' },
];

/**
 * Set of valid bare placeholder names (without braces).
 * Use this for validating template content before saving/activating a rule.
 * e.g. VALID_PLACEHOLDER_KEYS.has('staff_full_name') → true
 */
export const VALID_PLACEHOLDER_KEYS: ReadonlySet<string> = new Set(
  PLACEHOLDERS.map((p) => p.key.replace(/^\{\{|\}\}$/g, '')),
);

/**
 * Replace all placeholders in a string with their sample values.
 * Used in the live preview of the email template editor.
 */
export function replacePlaceholdersWithSamples(text: string): string {
  let result = text;
  for (const p of PLACEHOLDERS) {
    result = result.replaceAll(p.key, p.sampleValue);
  }
  return result;
}

/**
 * Replace all placeholders in a string with real values from a data map.
 * Used by the rule engine when generating the email queue.
 */
export function replacePlaceholders(
  text: string,
  values: Record<string, string>
): string {
  let result = text;
  for (const [key, value] of Object.entries(values)) {
    result = result.replaceAll(`{{${key}}}`, value);
  }
  return result;
}
