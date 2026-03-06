export interface EmailTemplate {
  id: string;
  subject: string;
  content: string; // HTML string produced by TipTap
  createdAt: import('firebase/firestore').Timestamp;
  updatedAt: import('firebase/firestore').Timestamp;
}

export type EmailTemplateFormValues = Omit<EmailTemplate, 'id' | 'createdAt' | 'updatedAt'>;
