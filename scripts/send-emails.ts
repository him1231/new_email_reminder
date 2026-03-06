/**
 * Daily email sender script — runs in GitHub Actions.
 *
 * Process:
 * 1. Initialise Firebase Admin SDK from FIREBASE_SERVICE_ACCOUNT env secret
 * 2. Query emailQueue for pending documents where scheduledFor <= now
 * 3. For each entry, send via Gmail SMTP (Nodemailer)
 * 4. Update document to 'sent' (with sentAt) or 'failed' (with error message)
 *
 * Runs: daily at 08:00 UTC via .github/workflows/send-emails.yml
 * Manual trigger: GitHub → Actions → Send Emails → Run workflow
 */

import { initializeApp, cert, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import nodemailer from 'nodemailer';

// ── Environment variables (set as GitHub Actions secrets) ─────────────────────
const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
const gmailUser = process.env.GMAIL_USER;
const gmailAppPassword = process.env.GMAIL_APP_PASSWORD;

if (!serviceAccountJson || !gmailUser || !gmailAppPassword) {
  console.error(
    'Missing required environment variables: FIREBASE_SERVICE_ACCOUNT, GMAIL_USER, GMAIL_APP_PASSWORD'
  );
  process.exit(1);
}

// ── Firebase Admin init ────────────────────────────────────────────────────────
const serviceAccount = JSON.parse(serviceAccountJson) as ServiceAccount;

initializeApp({ credential: cert(serviceAccount) });

const db = getFirestore();

// ── Gmail SMTP transporter ─────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: gmailUser,
    pass: gmailAppPassword,
  },
});

// ── Types ──────────────────────────────────────────────────────────────────────
interface EmailQueueDoc {
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  to: string;
  subject: string;
  content: string;
  scheduledFor: Timestamp;
  ruleId: string;
  templateId: string;
  cc?: string;
  bcc?: string;
}

// ── Main ───────────────────────────────────────────────────────────────────────
async function main() {
  const now = Timestamp.now();

  const snapshot = await db
    .collection('emailQueue')
    .where('status', '==', 'pending')
    .where('scheduledFor', '<=', now)
    .get();

  if (snapshot.empty) {
    console.log('No pending emails to send.');
    return;
  }

  console.log(`Found ${snapshot.docs.length} pending email(s). Sending...`);

  // Warn if batch is large (Gmail free tier ~500/day)
  if (snapshot.docs.length > 400) {
    console.warn(
      `WARNING: Batch size (${snapshot.docs.length}) is close to Gmail free tier daily limit (500).`
    );
  }

  let sentCount = 0;
  let failedCount = 0;

  for (const doc of snapshot.docs) {
    const data = doc.data() as EmailQueueDoc;

    // Process each email individually — one failure must not abort the whole batch
    try {
      await transporter.sendMail({
        from: `"Email Reminder" <${gmailUser}>`,
        to: data.to,
        subject: data.subject,
        html: data.content,
        cc: data.cc ?? undefined,
        bcc: data.bcc ?? undefined,
      });

      await doc.ref.update({
        status: 'sent',
        sentAt: Timestamp.now(),
      });

      sentCount++;
      console.log(`✓ Sent to ${data.to} (${doc.id})`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);

      await doc.ref.update({
        status: 'failed',
        error: message,
      });

      failedCount++;
      console.error(`✗ Failed to ${data.to} (${doc.id}): ${message}`);
    }
  }

  console.log(`\nDone. Sent: ${sentCount}, Failed: ${failedCount}`);
}

main().catch((err) => {
  console.error('Unexpected error in send-emails script:', err);
  process.exit(1);
});
