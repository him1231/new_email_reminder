import {
  collection,
  doc,
  updateDoc,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  type Unsubscribe,
} from 'firebase/firestore';
import { Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import type { EmailQueueEntry } from '@/types/emailQueue';

const COL = 'emailQueue';

/** Subscribe to the email queue in real time. Returns an unsubscribe function. */
export function subscribeEmailQueue(
  callback: (entries: EmailQueueEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, COL), orderBy('scheduledFor', 'desc'));
  return onSnapshot(q, (snap) => {
    const entries = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as EmailQueueEntry);
    callback(entries);
  }, (err) => onError?.(err));
}

/**
 * Write a queue entry using a deterministic document ID to ensure idempotency.
 * Re-running the queue generator will overwrite the same document, not create duplicates.
 */
export async function upsertQueueEntry(
  deterministicId: string,
  entry: Omit<EmailQueueEntry, 'id'>
): Promise<void> {
  await setDoc(doc(db, COL, deterministicId), entry, { merge: true });
}

/** Cancel a pending queue entry. */
export async function cancelQueueEntry(id: string): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    status: 'cancelled',
    updatedAt: Timestamp.now(),
  });
}

/**
 * Reset a failed queue entry to 'pending' so it is retried on the next cron run.
 * Clears the stored error message.
 */
export async function retryQueueEntry(id: string): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    status: 'pending',
    error: null,
    updatedAt: Timestamp.now(),
  });
}

/**
 * Cancel all entries with the given IDs in parallel.
 * Used for the "Cancel All Pending" bulk action.
 */
export async function cancelAllQueueEntries(ids: string[]): Promise<void> {
  await Promise.all(
    ids.map((id) =>
      updateDoc(doc(db, COL, id), { status: 'cancelled', updatedAt: Timestamp.now() })
    )
  );
}
