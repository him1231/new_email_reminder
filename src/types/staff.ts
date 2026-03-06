export interface Staff {
  id: string;
  fullName: string;
  staffNo: number;
  email: string;
  contactEffectiveDate: import('firebase/firestore').Timestamp;
  groupIds: string[];
  createdAt: import('firebase/firestore').Timestamp;
  updatedAt: import('firebase/firestore').Timestamp;
}

export type StaffFormValues = Omit<Staff, 'id' | 'createdAt' | 'updatedAt' | 'contactEffectiveDate'> & {
  contactEffectiveDate: string; // ISO date string in form, converted to Timestamp on save
};
