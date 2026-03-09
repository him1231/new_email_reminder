/**
 * Daily email sender script — runs in GitHub Actions.
 *
 * Process:
 * 1. Initialise Firebase Admin SDK from FIREBASE_SERVICE_ACCOUNT env secret
 * 2. Clean up any "claiming" documents stuck > 10 minutes (crash recovery)
 * 3. Query emailQueue for pending documents where scheduledFor <= now
 * 4. For each entry, atomically claim it (pending → claiming) via Firestore transaction
 * 5. Send via Gmail SMTP (Nodemailer) with retry (up to 3 attempts, exponential backoff)
 * 6. Update document to 'sent' (with sentAt) or 'failed' (with error + updatedAt)
 *
 * Race-condition safety: two concurrent cron runs cannot double-send the same email
 * because each claiming transaction is atomic — only one run can claim a given document.
 *
 * days_until_due: computed here at send time from scheduledFor, NOT at queue-generation
 * time, so the value is always accurate when the email is delivered.
 *
 * Runs: daily at 08:00 UTC via .github/workflows/send-emails.yml
 * Manual trigger: GitHub → Actions → Send Emails → Run workflow
 */

import { initializeApp, cert, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import nodemailer from 'nodemailer';
import DOMPurify from 'isomorphic-dompurify';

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
  status: 'pending' | 'claiming' | 'sent' | 'failed' | 'cancelled';
  to: string;
  subject: string;
  content: string;
  scheduledFor: Timestamp;
  ruleId: string;
  templateId: string;
  cc?: string;
  bcc?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Sleep for ms milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Send an email with retry logic.
 * Retries up to maxAttempts times with exponential backoff (capped at maxBackoffMs).
 */
async function sendWithRetry(
  options: nodemailer.SendMailOptions,
  maxAttempts = 3,
  baseBackoffMs = 2000,
  maxBackoffMs = 10000,
): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await transporter.sendMail(options);
      return; // success
    } catch (err) {
      if (attempt === maxAttempts) throw err; // exhausted retries
      const backoff = Math.min(baseBackoffMs * Math.pow(2, attempt - 1), maxBackoffMs);
      console.warn(`[retry] Attempt ${attempt}/${maxAttempts} failed. Retrying in ${backoff}ms…`);
      await sleep(backoff);
    }
  }
}

/**
 * Compute days until due relative to a reference date.
 * Used to replace the {{days_until_due}} placeholder at send time.
 */
function computeDaysUntilDue(scheduledFor: Timestamp, now: Date): number {
  return Math.round((scheduledFor.toDate().getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Replace {{days_until_due}} in a string with the computed value.
 */
function injectDaysUntilDue(text: string, days: number): string {
  return text.replaceAll('{{days_until_due}}', String(days));
}

// ── Main ───────────────────────────────────────────────────────────────────────
async function main() {
  const now = new Date();
  const nowTimestamp = Timestamp.fromDate(now);

  // ── Step 1: Clean up stuck "claiming" documents (crash recovery) ──────────
  // Documents stuck in 'claiming' for > 10 minutes are reset to 'pending'
  // so they can be retried on the next run.
  try {
    const tenMinutesAgo = Timestamp.fromMillis(nowTimestamp.toMillis() - 10 * 60 * 1000);
    const stuckSnap = await db
      .collection('emailQueue')
      .where('status', '==', 'claiming')
      .where('updatedAt', '<=', tenMinutesAgo)
      .get();

    if (!stuckSnap.empty) {
      console.warn(`Found ${stuckSnap.docs.length} stuck "claiming" document(s). Resetting to "pending"…`);
      await Promise.all(
        stuckSnap.docs.map((d) =>
          d.ref.update({ status: 'pending', updatedAt: Timestamp.now() })
        )
      );
    }
  } catch (cleanupErr) {
    console.warn('Cleanup of stuck claiming docs failed (non-fatal):', cleanupErr);
  }

  // ── Step 2: Query pending emails due now or in the past ───────────────────
  const snapshot = await db
    .collection('emailQueue')
    .where('status', '==', 'pending')
    .where('scheduledFor', '<=', nowTimestamp)
    .get();

  if (snapshot.empty) {
    console.log('No pending emails to send.');
    return;
  }

  console.log(`Found ${snapshot.docs.length} pending email(s). Processing…`);

  // Warn if batch is large (Gmail free tier ~500/day)
  if (snapshot.docs.length > 400) {
    console.warn(
      `WARNING: Batch size (${snapshot.docs.length}) is close to Gmail free tier daily limit (500).`
    );
  }

  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;

  // ── Step 3: Process emails sequentially ──────────────────────────────────
  // Sequential processing avoids race conditions with claiming and respects Gmail rate limits.
  for (const docSnap of snapshot.docs) {
    const docRef = docSnap.ref;

    // ── Atomically claim the document ──────────────────────────────────────
    // If another concurrent run has already claimed this document, the transaction
    // detects status !== 'pending' and we skip it.
    let claimed = false;
    try {
      await db.runTransaction(async (tx) => {
        const freshDoc = await tx.get(docRef);
        if (!freshDoc.exists || freshDoc.data()?.status !== 'pending') {
          return; // already claimed — skip
        }
        tx.update(docRef, { status: 'claiming', updatedAt: Timestamp.now() });
        claimed = true;
      });
    } catch (txErr) {
      console.error(`✗ Transaction failed for ${docSnap.id}: ${txErr instanceof Error ? txErr.message : String(txErr)}`);
      continue;
    }

    if (!claimed) {
      skippedCount++;
      console.log(`→ Skipped ${docSnap.id} (already claimed by another run).`);
      continue;
    }

    const data = docSnap.data() as EmailQueueDoc;

    // ── Compute {{days_until_due}} at send time ────────────────────────────
    const daysUntilDue = computeDaysUntilDue(data.scheduledFor, now);
    const renderedContent = injectDaysUntilDue(data.content, daysUntilDue);
    const sanitizedContent = DOMPurify.sanitize(renderedContent, { USE_PROFILES: { html: true } });
    const renderedSubject = injectDaysUntilDue(data.subject, daysUntilDue);

    // ── Send the email with retry ──────────────────────────────────────────
    try {
      await sendWithRetry({
        from: `"Email Reminder" <${gmailUser}>`,
        to: data.to,
        subject: renderedSubject,
        html: sanitizedContent,
        cc: data.cc ?? undefined,
        bcc: data.bcc ?? undefined,
      });

      await docRef.update({
        status: 'sent',
        sentAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      sentCount++;
      console.log(`✓ Sent to ${data.to} (${docSnap.id})`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);

      await docRef.update({
        status: 'failed',
        error: message,
        updatedAt: Timestamp.now(),
      });

      failedCount++;
      console.error(`✗ Failed to ${data.to} (${docSnap.id}): ${message}`);
    }
  }

  const summary = `Done. Sent: ${sentCount}, Failed: ${failedCount}, Skipped: ${skippedCount}`;
  console.log(`\n${summary}`);
}

main().catch((err) => {
  console.error('Unexpected error in send-emails script:', err);
  process.exit(1);
});

