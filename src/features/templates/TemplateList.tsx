import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getEmailTemplates, deleteEmailTemplate } from '@/services/firestore/templates';
import type { EmailTemplate } from '@/types/template';
import styles from './TemplateList.module.css';

export function TemplateList() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    getEmailTemplates()
      .then(setTemplates)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id: string) {
    if (!confirm('Delete this template?')) return;
    setDeletingId(id);
    try {
      await deleteEmailTemplate(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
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
        <h1 className={styles.title}>Email Templates</h1>
        <Link to="/templates/new" className={styles.addBtn}>+ New Template</Link>
      </header>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {templates.length === 0 ? (
        <div className={styles.empty}>
          <p>No email templates yet.</p>
          <Link to="/templates/new" className={styles.addBtn}>Create first template</Link>
        </div>
      ) : (
        <div className={styles.grid}>
          {templates.map((t) => (
            <div key={t.id} className={styles.card}>
              <p className={styles.cardSubject}>{t.subject}</p>
              <p className={styles.cardPreview}
                dangerouslySetInnerHTML={{ __html: t.content.replace(/<[^>]+>/g, ' ').slice(0, 120) + '…' }}
              />
              <div className={styles.cardActions}>
                <Link to={`/templates/${t.id}/edit`} className={styles.editBtn}>Edit</Link>
                <button
                  className={styles.deleteBtn}
                  onClick={() => handleDelete(t.id)}
                  disabled={deletingId === t.id}
                >
                  {deletingId === t.id ? '…' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
