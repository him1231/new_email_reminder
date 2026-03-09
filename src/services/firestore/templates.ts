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
import type { EmailTemplate, EmailTemplateFormValues } from '@/types/template';

const COL = 'emailTemplates';

export async function getEmailTemplates(): Promise<EmailTemplate[]> {
  const q = query(collection(db, COL), orderBy('updatedAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as EmailTemplate);
}

export async function getEmailTemplateById(id: string): Promise<EmailTemplate | null> {
  const snap = await getDoc(doc(db, COL, id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as EmailTemplate) : null;
}

export async function createEmailTemplate(values: EmailTemplateFormValues): Promise<string> {
  const ref = await addDoc(collection(db, COL), {
    ...values,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateEmailTemplate(
  id: string,
  values: EmailTemplateFormValues
): Promise<void> {
  await updateDoc(doc(db, COL, id), { ...values, updatedAt: serverTimestamp() });
}

export async function deleteEmailTemplate(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}
