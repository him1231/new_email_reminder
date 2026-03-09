import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getRules, deleteRule, setRuleEnabled } from '@/services/firestore/rules';
import { getEmailTemplates } from '@/services/firestore/templates';
import { getStaff } from '@/services/firestore/staff';
import { getGroupTasks } from '@/services/firestore/tasks';
import { ConfirmModal } from '@/components/ConfirmModal';
import type { Rule } from '@/types/rule';
import type { EmailTemplate } from '@/types/template';
import type { Staff } from '@/types/staff';
import type { GroupTask } from '@/types/task';
import styles from './RuleList.module.css';

export function RuleList() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([getRules(), getEmailTemplates(), getStaff(), getGroupTasks()])
      .then(([r, t, s, tk]) => { setRules(r); setTemplates(t); setStaff(s); setTasks(tk); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function resolveTarget(rule: Rule): string {
    if (rule.targetId === 'all') return 'All';
    if (rule.trigger === 'staff') {
      return staff.find((s) => s.id === rule.targetId)?.fullName ?? rule.targetId;
    }
    return tasks.find((t) => t.id === rule.targetId)?.name ?? rule.targetId;
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await deleteRule(id);
      setRules((prev) => prev.filter((r) => r.id !== id));
      toast.success('Rule deleted');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      toast.error(msg);
      setError(msg);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleToggleEnabled(id: string, current: boolean) {
    setTogglingId(id);
    try {
      await setRuleEnabled(id, !current);
      setRules((prev) => prev.map((r) => r.id === id ? { ...r, isEnabled: !current } : r));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Toggle failed');
    } finally {
      setTogglingId(null);
    }
  }

  if (loading) return <div className={styles.page}><div className={styles.spinner} /></div>;

  const filteredRules = search.trim()
    ? rules.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()))
    : rules;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Rules</h1>
        <Link to="/rules/new" className={styles.addBtn}>+ New Rule</Link>
      </header>

      {error && <p className={styles.errorBanner}>{error}</p>}

      <div className={styles.searchBar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search rules by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search rules"
        />
      </div>

      {rules.length === 0 ? (
        <div className={styles.empty}>
          <p>No rules yet. Rules control when emails are enqueued.</p>
          <Link to="/rules/new" className={styles.addBtn}>Create first rule</Link>
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Trigger</th>
                <th>Target</th>
                <th>Date Field</th>
                <th>Offset</th>
                <th>Template</th>
                <th>Enabled</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredRules.map((rule) => {
                const tmpl = templates.find((t) => t.id === rule.templateId);
                const offsetLabel = `${rule.offset >= 0 ? '+' : ''}${rule.offset} ${rule.unit}(s)`;
                return (
                  <tr key={rule.id}>
                    <td>{rule.name}</td>
                    <td>
                      <span className={rule.trigger === 'staff' ? styles.badgeStaff : styles.badgeTask}>
                        {rule.trigger}
                      </span>
                    </td>
                    <td className={styles.muted}>{resolveTarget(rule)}</td>
                    <td className={styles.muted}>{rule.dateField}</td>
                    <td className={styles.muted}>{offsetLabel}</td>
                    <td className={styles.muted}>{tmpl?.subject ?? '—'}</td>
                    <td>
                      <span className={(rule.isEnabled ?? true) ? styles.enabledBadge : styles.disabledBadge}>
                        {(rule.isEnabled ?? true) ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className={styles.actions}>
                      <Link to={`/rules/${rule.id}/edit`} className={styles.editBtn} aria-label={`Edit rule ${rule.name}`}>Edit</Link>
                      <button
                        className={styles.toggleBtn}
                        onClick={() => handleToggleEnabled(rule.id, rule.isEnabled ?? true)}
                        disabled={togglingId === rule.id}
                        aria-label={`${(rule.isEnabled ?? true) ? 'Disable' : 'Enable'} rule ${rule.name}`}
                      >
                        {togglingId === rule.id ? '…' : (rule.isEnabled ?? true) ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        className={styles.deleteBtn}
                        onClick={() => setConfirmDeleteId(rule.id)}
                        disabled={deletingId === rule.id}
                        aria-label={`Delete rule ${rule.name}`}
                      >
                        {deletingId === rule.id ? '…' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmModal
        open={confirmDeleteId !== null}
        title="Delete Rule"
        message="Are you sure you want to delete this rule? Pending emails generated by this rule will remain in the queue."
        confirmLabel="Delete"
        onConfirm={() => { const id = confirmDeleteId!; setConfirmDeleteId(null); handleDelete(id); }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
