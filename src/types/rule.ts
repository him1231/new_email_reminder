export type RuleTrigger = 'staff' | 'task';
export type RuleTargetId = string | 'all';

export interface Rule {
  id: string;
  name: string;
  trigger: RuleTrigger;
  /** Specific staff/task ID, or 'all' for all staff/tasks */
  targetId: RuleTargetId;
  /** Date field to base scheduling on (e.g. 'contactEffectiveDate' or 'dueDate') */
  dateField: string;
  offset: number;
  unit: import('./task').OffsetUnit;
  templateId: string;
  cc?: string;   // comma-separated emails
  bcc?: string;  // comma-separated emails
  /** When false, the rule is skipped during email generation. Defaults to true. */
  isEnabled: boolean;
  createdAt: import('firebase/firestore').Timestamp;
  updatedAt: import('firebase/firestore').Timestamp;
}

export type RuleFormValues = Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>;
