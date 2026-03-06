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
import type { Staff, StaffFormValues } from '@/types/staff';

const COL = 'staff';

export async function getStaff(): Promise<Staff[]> {
  const q = query(collection(db, COL), orderBy('fullName'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Staff);
}

export async function getStaffById(id: string): Promise<Staff | null> {
  const snap = await getDoc(doc(db, COL, id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Staff) : null;
}

export async function createStaff(values: StaffFormValues): Promise<string> {
  const ref = await addDoc(collection(db, COL), {
    ...values,
    contactEffectiveDate: Timestamp.fromDate(new Date(values.contactEffectiveDate)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateStaff(id: string, values: StaffFormValues): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    ...values,
    contactEffectiveDate: Timestamp.fromDate(new Date(values.contactEffectiveDate)),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteStaff(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}
