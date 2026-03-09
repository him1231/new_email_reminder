import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getStaffGroups, deleteStaffGroup } from '@/services/firestore/staffGroups';
import { getStaff } from '@/services/firestore/staff';
import { ConfirmModal } from '@/components/ConfirmModal';
import type { StaffGroup } from '@/types/staffGroup';
import type { Staff } from '@/types/staff';
import styles from './StaffGroupList.module.css';

export function StaffGroupList() {
  const [groups, setGroups] = useState<StaffGroup[]>([]);
  const [allStaff, setAllStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([getStaffGroups(), getStaff()])
      .then(([grps, staff]) => { setGroups(grps); setAllStaff(staff); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await deleteStaffGroup(id);
      setGroups((prev) => prev.filter((g) => g.id !== id));
      toast.success('Staff group deleted');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      toast.error(msg);
      setError(msg);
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

      <div className={styles.searchBar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search groups by name or description…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search staff groups"
        />
      </div>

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
              {buildTree(
                search.trim()
                  ? groups.filter((g) =>
                      g.name.toLowerCase().includes(search.toLowerCase()) ||
                      (g.description ?? '').toLowerCase().includes(search.toLowerCase())
                    )
                  : groups
              ).map(({ depth, ...group }) => {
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
                      <Link to={`/staff-groups/${group.id}/edit`} className={styles.editBtn} aria-label={`Edit ${group.name}`}>
                        Edit
                      </Link>
                      <button
                        className={styles.deleteBtn}
                        onClick={() => setConfirmDeleteId(group.id)}
                        disabled={deletingId === group.id}
                        aria-label={`Delete ${group.name}`}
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
      <ConfirmModal
        open={confirmDeleteId !== null}
        title="Delete Staff Group"
        message={(() => {
          const memberCount = allStaff.filter((s) => s.groupIds.includes(confirmDeleteId!)).length;
          const childCount = groups.filter((g) => g.parentId === confirmDeleteId).length;
          const parts: string[] = [];
          if (memberCount > 0) parts.push(`${memberCount} staff member(s) belong to this group`);
          if (childCount > 0) parts.push(`${childCount} sub-group(s) have this group as parent`);
          return parts.length > 0
            ? `Warning: ${parts.join(' and ')}. Deleting this group will not remove those relationships. Are you sure?`
            : 'Are you sure you want to delete this staff group? This action cannot be undone.';
        })()}
        confirmLabel="Delete"
        onConfirm={() => { const id = confirmDeleteId!; setConfirmDeleteId(null); handleDelete(id); }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
