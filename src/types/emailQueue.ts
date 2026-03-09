export type EmailStatus = 'pending' | 'claiming' | 'sent' | 'failed' | 'cancelled';

export interface EmailQueueEntry {
  id: string;
  status: EmailStatus;
  to: string;
  subject: string;
  /** Rendered HTML with all placeholders substituted except {{days_until_due}} which is resolved at send time. */
  content: string;
  scheduledFor: import('firebase/firestore').Timestamp;
  sentAt?: import('firebase/firestore').Timestamp;
  updatedAt?: import('firebase/firestore').Timestamp;
  error?: string;
  ruleId: string;
  templateId: string;
  cc?: string;
  bcc?: string;
}
