import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStaff, deleteStaff } from '@/services/firestore/staff';
import { getStaffGroups } from '@/services/firestore/staffGroups';
import type { Staff } from '@/types/staff';
import type { StaffGroup } from '@/types/staffGroup';
import styles from './StaffList.module.css';

function formatTimestampDate(ts: import('firebase/firestore').Timestamp | undefined): string {
  if (!ts) return '—';
  return ts.toDate().toISOString().split('T')[0];
}

export function StaffList() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [groups, setGroups] = useState<StaffGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getStaff(), getStaffGroups()])
      .then(([staffData, groupData]) => {
        setStaff(staffData);
        setGroups(groupData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function groupNames(ids: string[]) {
    if (!ids.length) return '—';
    return ids
      .map((id) => groups.find((g) => g.id === id)?.name ?? id)
      .join(', ');
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this staff member?')) return;
    setDeletingId(id);
    try {
      await deleteStaff(id);
      setStaff((prev) => prev.filter((s) => s.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return <div className={styles.page}><div className={styles.spinner} role="status" /></div>;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Staff</h1>
        <Link to="/staff/new" className={styles.addBtn}>+ New Staff</Link>
      </header>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {staff.length === 0 ? (
        <div className={styles.empty}>
          <p>No staff members yet.</p>
          <Link to="/staff/new" className={styles.addBtn}>Add first staff member</Link>
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Staff No.</th>
                <th>Email</th>
                <th>Groups</th>
                <th>Effective Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                  <tr key={s.id}>
                    <td>{s.fullName}</td>
                    <td className={styles.muted}>{s.staffNo ?? '—'}</td>
                    <td>{s.email}</td>
                    <td className={styles.muted}>{groupNames(s.groupIds)}</td>
                    <td className={styles.muted}>{formatTimestampDate(s.contactEffectiveDate)}</td>
                    <td className={styles.actions}>
                      <Link to={`/staff/${s.id}/edit`} className={styles.editBtn}>Edit</Link>
                      <button
                        className={styles.deleteBtn}
                        onClick={() => handleDelete(s.id)}
                        disabled={deletingId === s.id}
                      >
                        {deletingId === s.id ? '…' : 'Delete'}
                      </button>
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
