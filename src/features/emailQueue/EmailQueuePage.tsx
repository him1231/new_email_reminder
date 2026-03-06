import { useEffect, useState } from 'react';
import { subscribeEmailQueue, cancelQueueEntry, upsertQueueEntry } from '@/services/firestore/emailQueue';
import { getRules } from '@/services/firestore/rules';
import { getStaff } from '@/services/firestore/staff';
import { getGroupTasks } from '@/services/firestore/tasks';
import { getEmailTemplates } from '@/services/firestore/templates';
import { evaluateRules } from '@/utils/ruleEngine';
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
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeEmailQueue(
      (data) => setEntries(data),
      (err) => setError(err.message),
    );
    return unsubscribe;
  }, []);

  const filtered = tab === 'all' ? entries : entries.filter((e) => e.status === tab);

  async function handleCancel(id: string) {
    if (!confirm('Cancel this queued email?')) return;
    setCancellingId(id);
    try {
      await cancelQueueEntry(id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Cancel failed');
    } finally {
      setCancellingId(null);
    }
  }

  async function handleRegenerate() {
    if (!confirm('Regenerate queue? This will add/update pending emails based on current rules.')) return;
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Regeneration failed');
    } finally {
      setRegenerating(false);
    }
  }

  const counts = {
    all: entries.length,
    pending: entries.filter((e) => e.status === 'pending').length,
    sent: entries.filter((e) => e.status === 'sent').length,
    failed: entries.filter((e) => e.status === 'failed').length,
    cancelled: entries.filter((e) => e.status === 'cancelled').length,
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
                      >
                        {cancellingId === entry.id ? '…' : 'Cancel'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
