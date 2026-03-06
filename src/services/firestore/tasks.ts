import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { GroupTask, GroupTaskFormValues } from '@/types/task';

const COL = 'groupTasks';

export async function getGroupTasks(): Promise<GroupTask[]> {
  const q = query(collection(db, COL), orderBy('name'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as GroupTask);
}

export async function getGroupTaskById(id: string): Promise<GroupTask | null> {
  const snap = await getDoc(doc(db, COL, id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as GroupTask) : null;
}

export async function createGroupTask(values: GroupTaskFormValues): Promise<string> {
  const data: Record<string, unknown> = { ...values };
  if (values.dueType === 'fixed' && values.fixDueDate) {
    data.fixDueDate = Timestamp.fromDate(new Date(values.fixDueDate));
  } else {
    delete data.fixDueDate;
  }
  if (values.dueType === 'depend') {
    delete data.fixDueDate;
  } else {
    delete data.staffField;
    delete data.offset;
    delete data.unit;
  }
  const ref = await addDoc(collection(db, COL), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateGroupTask(id: string, values: GroupTaskFormValues): Promise<void> {
  const data: Record<string, unknown> = { ...values };
  if (values.dueType === 'fixed' && values.fixDueDate) {
    data.fixDueDate = Timestamp.fromDate(new Date(values.fixDueDate));
  } else {
    delete data.fixDueDate;
  }
  if (values.dueType !== 'depend') {
    delete data.staffField;
    delete data.offset;
    delete data.unit;
  }
  await updateDoc(doc(db, COL, id), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteGroupTask(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}
