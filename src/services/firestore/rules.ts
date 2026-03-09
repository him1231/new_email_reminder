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
} from 'firebase/firestore';
import { db } from '../firebase';
import type { Rule, RuleFormValues } from '@/types/rule';

const COL = 'rules';

export async function getRules(): Promise<Rule[]> {
  const q = query(collection(db, COL), orderBy('name'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Rule);
}

export async function getRuleById(id: string): Promise<Rule | null> {
  const snap = await getDoc(doc(db, COL, id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Rule) : null;
}

export async function createRule(values: RuleFormValues): Promise<string> {
  const ref = await addDoc(collection(db, COL), {
    ...values,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateRule(id: string, values: RuleFormValues): Promise<void> {
  await updateDoc(doc(db, COL, id), { ...values, updatedAt: serverTimestamp() });
}

export async function deleteRule(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

export async function setRuleEnabled(id: string, enabled: boolean): Promise<void> {
  await updateDoc(doc(db, COL, id), { isEnabled: enabled, updatedAt: serverTimestamp() });
}
