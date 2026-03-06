import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { StaffGroup, StaffGroupFormValues } from '@/types/staffGroup';

const COL = 'staffGroups';

export async function getStaffGroups(): Promise<StaffGroup[]> {
  const q = query(collection(db, COL), orderBy('name'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as StaffGroup);
}

export async function createStaffGroup(values: StaffGroupFormValues): Promise<string> {
  const ref = await addDoc(collection(db, COL), {
    ...values,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateStaffGroup(id: string, values: StaffGroupFormValues): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    ...values,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteStaffGroup(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

/** Returns all descendant IDs of a given group (used to prevent circular parent selection). */
export function getDescendantIds(groupId: string, allGroups: StaffGroup[]): string[] {
  const result: string[] = [];
  const queue = [groupId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = allGroups.filter((g) => g.parentId === current);
    for (const child of children) {
      result.push(child.id);
      queue.push(child.id);
    }
  }
  return result;
}
