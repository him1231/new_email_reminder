export interface StaffGroup {
  id: string;
  name: string;
  description?: string;
  parentId: string | null;
  createdAt: import('firebase/firestore').Timestamp;
  updatedAt: import('firebase/firestore').Timestamp;
}

export type StaffGroupFormValues = Omit<StaffGroup, 'id' | 'createdAt' | 'updatedAt'>;
