import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStaffGroups, deleteStaffGroup } from '@/services/firestore/staffGroups';
import type { StaffGroup } from '@/types/staffGroup';
import styles from './StaffGroupList.module.css';

export function StaffGroupList() {
  const [groups, setGroups] = useState<StaffGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    getStaffGroups()
      .then(setGroups)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id: string) {
    if (!confirm('Delete this staff group?')) return;
    setDeletingId(id);
    try {
      await deleteStaffGroup(id);
      setGroups((prev) => prev.filter((g) => g.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  }

  function buildTree(groups: StaffGroup[]): (StaffGroup & { depth: number })[] {
    const result: (StaffGroup & { depth: number })[] = [];

    function walk(parentId: string | null, depth: number) {
      groups
        .filter((g) => (g.parentId ?? null) === parentId)
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((g) => {
          result.push({ ...g, depth });
          walk(g.id, depth + 1);
        });
    }
    walk(null, 0);

    // If tree has no roots somehow, fall back to flat list
    if (result.length === 0 && groups.length > 0) {
      return groups.map((g) => ({ ...g, depth: 0 }));
    }
    return result;
  }

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.spinner} role="status" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Staff Groups</h1>
        <Link to="/staff-groups/new" className={styles.addBtn}>+ New Group</Link>
      </header>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {groups.length === 0 ? (
        <div className={styles.empty}>
          <p>No staff groups yet.</p>
          <Link to="/staff-groups/new" className={styles.addBtn}>Create first group</Link>
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Parent</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {buildTree(groups).map(({ depth, ...group }) => {
                const parent = groups.find((g) => g.id === group.parentId);
                return (
                  <tr key={group.id}>
                    <td>
                      <span style={{ paddingLeft: depth * 20 }}>
                        {depth > 0 && <span className={styles.indent}>↳ </span>}
                        {group.name}
                      </span>
                    </td>
                    <td className={styles.muted}>{group.description || '—'}</td>
                    <td className={styles.muted}>{parent?.name ?? '—'}</td>
                    <td className={styles.actions}>
                      <Link to={`/staff-groups/${group.id}/edit`} className={styles.editBtn}>
                        Edit
                      </Link>
                      <button
                        className={styles.deleteBtn}
                        onClick={() => handleDelete(group.id)}
                        disabled={deletingId === group.id}
                      >
                        {deletingId === group.id ? '...' : 'Delete'}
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
