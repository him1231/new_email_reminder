import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { subscribeEmailQueue, cancelQueueEntry, upsertQueueEntry, retryQueueEntry, cancelAllQueueEntries } from '@/services/firestore/emailQueue';
import { getRules } from '@/services/firestore/rules';
import { getStaff } from '@/services/firestore/staff';
import { getGroupTasks } from '@/services/firestore/tasks';
import { getEmailTemplates } from '@/services/firestore/templates';
import { evaluateRules } from '@/utils/ruleEngine';
import { ConfirmModal } from '@/components/ConfirmModal';
import type { EmailQueueEntry, EmailStatus } from '@/types/emailQueue';
import styles from './EmailQueuePage.module.css';

const STATUS_TABS: { value: EmailStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'sent', label: 'Sent' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function formatTs(ts: import('firebase/firestore').Timestamp | undefined): string {
  if (!ts) return '—';
  return ts.toDate().toLocaleString();
}

export function EmailQueuePage() {
  const [entries, setEntries] = useState<EmailQueueEntry[]>([]);
  const [tab, setTab] = useState<EmailStatus | 'all'>('all');
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [cancellingAll, setCancellingAll] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeEmailQueue(
      (data) => setEntries(data),
      (err) => setError(err.message),
    );
    return unsubscribe;
  }, []);

  const filtered = tab === 'all' ? entries : entries.filter((e) => e.status === tab);

  async function handleCancel(id: string) {
    setConfirmAction({
      title: 'Cancel Email',
      message: 'Are you sure you want to cancel this queued email?',
      onConfirm: async () => {
        setConfirmAction(null);
        setCancellingId(id);
        try {
          await cancelQueueEntry(id);
          toast.success('Email cancelled');
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Cancel failed';
          toast.error(msg);
          setError(msg);
        } finally {
          setCancellingId(null);
        }
      },
    });
  }

  async function handleRetry(id: string) {
    setRetryingId(id);
    try {
      await retryQueueEntry(id);
      toast.success('Email re-queued for next send');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Retry failed';
      toast.error(msg);
      setError(msg);
    } finally {
      setRetryingId(null);
    }
  }

  function handleCancelAll() {
    const pendingIds = entries.filter((e) => e.status === 'pending').map((e) => e.id);
    if (pendingIds.length === 0) return;
    setConfirmAction({
      title: 'Cancel All Pending',
      message: `Cancel all ${pendingIds.length} pending email(s)? This cannot be undone.`,
      onConfirm: async () => {
        setConfirmAction(null);
        setCancellingAll(true);
        try {
          await cancelAllQueueEntries(pendingIds);
          toast.success(`Cancelled ${pendingIds.length} pending email(s)`);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Cancel all failed';
          toast.error(msg);
          setError(msg);
        } finally {
          setCancellingAll(false);
        }
      },
    });
  }

  async function handleRegenerate() {
    setConfirmAction({
      title: 'Regenerate Queue',
      message: 'Regenerate queue? This will add/update pending emails based on current rules and staff data.',
      onConfirm: async () => {
        setConfirmAction(null);
        setRegenerating(true);
        setError(null);
        try {
          const [rules, staff, tasks, templates] = await Promise.all([
            getRules(),
            getStaff(),
            getGroupTasks(),
            getEmailTemplates(),
          ]);
          const items = evaluateRules({ rules, staff, tasks, templates, today: new Date() });
          await Promise.all(items.map(({ entry, deterministicId }) => upsertQueueEntry(deterministicId, entry)));
          toast.success(`Queue regenerated — ${items.length} email(s) upserted`);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Regeneration failed';
          toast.error(msg);
          setError(msg);
        } finally {
          setRegenerating(false);
        }
      },
    });
  }

  const counts: Record<string, number> = {
    all: entries.length,
    pending: entries.filter((e) => e.status === 'pending').length,
    sent: entries.filter((e) => e.status === 'sent').length,
    failed: entries.filter((e) => e.status === 'failed').length,
    cancelled: entries.filter((e) => e.status === 'cancelled').length,
    claiming: entries.filter((e) => e.status === 'claiming').length,
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Email Queue</h1>
        <button
          className={styles.regenerateBtn}
          onClick={handleRegenerate}
          disabled={regenerating}
        >
          {regenerating ? 'Regenerating…' : '⟳ Regenerate Queue'}
        </button>
        <button
          className={styles.cancelAllBtn}
          onClick={handleCancelAll}
          disabled={cancellingAll || entries.filter((e) => e.status === 'pending').length === 0}
        >
          {cancellingAll ? 'Cancelling…' : 'Cancel All Pending'}
        </button>
      </header>

      {error && <p className={styles.errorBanner}>{error}</p>}

      <div className={styles.tabs} role="tablist">
        {STATUS_TABS.map(({ value, label }) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            className={[styles.tab, tab === value ? styles.tabActive : ''].join(' ')}
            onClick={() => setTab(value)}
          >
            {label}
            <span className={styles.tabCount}>{counts[value]}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className={styles.empty}>No emails in this status.</div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>To</th>
                <th>Subject</th>
                <th>Scheduled</th>
                <th>Status</th>
                <th>Sent / Error</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.to}</td>
                  <td className={styles.subject}>{entry.subject}</td>
                  <td className={styles.muted}>{formatTs(entry.scheduledFor)}</td>
                  <td>
                    <span className={styles[`badge_${entry.status}` as keyof typeof styles]}>
                      {entry.status}
                    </span>
                  </td>
                  <td className={styles.muted}>
                    {entry.sentAt ? formatTs(entry.sentAt) : entry.error ?? '—'}
                  </td>
                  <td>
                    {entry.status === 'pending' && (
                      <button
                        className={styles.cancelBtn}
                        onClick={() => handleCancel(entry.id)}
                        disabled={cancellingId === entry.id}
                        aria-label={`Cancel email to ${entry.to}`}
                      >
                        {cancellingId === entry.id ? '…' : 'Cancel'}
                      </button>
                    )}
                    {entry.status === 'failed' && (
                      <button
                        className={styles.retryBtn}
                        onClick={() => handleRetry(entry.id)}
                        disabled={retryingId === entry.id}
                        aria-label={`Retry email to ${entry.to}`}
                      >
                        {retryingId === entry.id ? '…' : 'Retry'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmModal
        open={confirmAction !== null}
        title={confirmAction?.title ?? ''}
        message={confirmAction?.message ?? ''}
        confirmLabel={confirmAction?.title.startsWith('Delete') ? 'Delete' : 'Confirm'}
        isDanger={confirmAction?.title.startsWith('Delete') ?? false}
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
