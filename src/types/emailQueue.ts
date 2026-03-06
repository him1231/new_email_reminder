export type EmailStatus = 'pending' | 'sent' | 'failed' | 'cancelled';

export interface EmailQueueEntry {
  id: string;
  status: EmailStatus;
  to: string;
  subject: string;
  content: string; // rendered HTML with placeholders substituted
  scheduledFor: import('firebase/firestore').Timestamp;
  sentAt?: import('firebase/firestore').Timestamp;
  error?: string;
  ruleId: string;
  templateId: string;
  cc?: string;
  bcc?: string;
}
