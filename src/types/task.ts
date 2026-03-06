export type DueType = 'fixed' | 'depend';
export type OffsetUnit = 'day' | 'week' | 'month' | 'year';

// Known date-type fields on the Staff schema.
// Extend this array when new date fields are added to Staff.
export const STAFF_DATE_FIELDS = ['contactEffectiveDate'] as const;
export type StaffDateField = (typeof STAFF_DATE_FIELDS)[number];

export interface GroupTask {
  id: string;
  name: string;
  description: string;
  staffGroupId: string;
  dueType: DueType;
  // Used when dueType === 'fixed'
  fixDueDate?: import('firebase/firestore').Timestamp;
  // Used when dueType === 'depend'
  staffField?: StaffDateField;
  offset?: number;
  unit?: OffsetUnit;
  createdAt: import('firebase/firestore').Timestamp;
  updatedAt: import('firebase/firestore').Timestamp;
}

export type GroupTaskFormValues = Omit<GroupTask, 'id' | 'createdAt' | 'updatedAt' | 'fixDueDate'> & {
  fixDueDate?: string; // ISO date string in form
};
