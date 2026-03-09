import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getEmailTemplates, deleteEmailTemplate } from '@/services/firestore/templates';
import { getRules } from '@/services/firestore/rules';
import { ConfirmModal } from '@/components/ConfirmModal';
import type { EmailTemplate } from '@/types/template';
import type { Rule } from '@/types/rule';
import styles from './TemplateList.module.css';

export function TemplateList() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [allRules, setAllRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([getEmailTemplates(), getRules()])
      .then(([tpls, rules]) => { setTemplates(tpls); setAllRules(rules); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await deleteEmailTemplate(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      toast.success('Template deleted');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      toast.error(msg);
      setError(msg);
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <div className={styles.page}><div className={styles.spinner} /></div>;

  const filteredTemplates = search.trim()
    ? templates.filter((t) => t.subject.toLowerCase().includes(search.toLowerCase()))
    : templates;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Email Templates</h1>
        <Link to="/templates/new" className={styles.addBtn}>+ New Template</Link>
      </header>

      {error && <p className={styles.errorBanner}>{error}</p>}

      <div className={styles.searchBar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search templates by subject…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search templates"
        />
      </div>

      {templates.length === 0 ? (
        <div className={styles.empty}>
          <p>No email templates yet.</p>
          <Link to="/templates/new" className={styles.addBtn}>Create first template</Link>
        </div>
      ) : (
        <div className={styles.grid}>
          {filteredTemplates.map((t) => (
            <div key={t.id} className={styles.card}>
              <p className={styles.cardSubject}>{t.subject}</p>
              <p className={styles.cardPreview}
                dangerouslySetInnerHTML={{ __html: t.content.replace(/<[^>]+>/g, ' ').slice(0, 120) + '…' }}
              />
              <div className={styles.cardActions}>
                <Link to={`/templates/${t.id}/edit`} className={styles.editBtn} aria-label={`Edit template ${t.subject}`}>Edit</Link>
                <button
                  className={styles.deleteBtn}
                  onClick={() => setConfirmDeleteId(t.id)}
                  disabled={deletingId === t.id}
                  aria-label={`Delete template ${t.subject}`}
                >
                  {deletingId === t.id ? '…' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmModal
        open={confirmDeleteId !== null}
        title="Delete Template"
        message={(() => {
          const count = allRules.filter((r) => r.templateId === confirmDeleteId).length;
          return count > 0
            ? `This template is used by ${count} rule(s). Deleting it will cause those rules to stop sending emails. Are you sure?`
            : 'Are you sure you want to delete this template? This action cannot be undone.';
        })()}
        confirmLabel="Delete"
        onConfirm={() => { const id = confirmDeleteId!; setConfirmDeleteId(null); handleDelete(id); }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
