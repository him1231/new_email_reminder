import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getRules, deleteRule } from '@/services/firestore/rules';
import { getEmailTemplates } from '@/services/firestore/templates';
import { getStaff } from '@/services/firestore/staff';
import { getGroupTasks } from '@/services/firestore/tasks';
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
    if (!confirm('Delete this rule?')) return;
    setDeletingId(id);
    try {
      await deleteRule(id);
      setRules((prev) => prev.filter((r) => r.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <div className={styles.page}><div className={styles.spinner} /></div>;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Rules</h1>
        <Link to="/rules/new" className={styles.addBtn}>+ New Rule</Link>
      </header>

      {error && <p className={styles.errorBanner}>{error}</p>}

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
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => {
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
                    <td className={styles.actions}>
                      <Link to={`/rules/${rule.id}/edit`} className={styles.editBtn}>Edit</Link>
                      <button
                        className={styles.deleteBtn}
                        onClick={() => handleDelete(rule.id)}
                        disabled={deletingId === rule.id}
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
    </div>
  );
}
