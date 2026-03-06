/**
 * Template placeholder definitions.
 *
 * Each placeholder has:
 * - key:        The string inserted into subject/content (e.g. {{staff_full_name}})
 * - label:      Human-readable label shown on the placeholder button
 * - sampleValue: Value used in the live template preview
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
