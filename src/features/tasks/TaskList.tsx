import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getGroupTasks, deleteGroupTask } from '@/services/firestore/tasks';
import { getStaffGroups } from '@/services/firestore/staffGroups';
import type { GroupTask } from '@/types/task';
import type { StaffGroup } from '@/types/staffGroup';
import styles from './TaskList.module.css';

function formatDue(task: GroupTask): string {
  if (task.dueType === 'fixed') {
    return task.fixDueDate ? task.fixDueDate.toDate().toISOString().split('T')[0] : '—';
  }
  const sign = (task.offset ?? 0) >= 0 ? '+' : '';
  return `${sign}${task.offset ?? 0} ${task.unit ?? 'day'}(s) after ${task.staffField ?? '—'}`;
}

export function TaskList() {
  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [groups, setGroups] = useState<StaffGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getGroupTasks(), getStaffGroups()])
      .then(([taskData, groupData]) => { setTasks(taskData); setGroups(groupData); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id: string) {
    if (!confirm('Delete this task?')) return;
    setDeletingId(id);
    try {
      await deleteGroupTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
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
        <h1 className={styles.title}>Group Tasks</h1>
        <Link to="/tasks/new" className={styles.addBtn}>+ New Task</Link>
      </header>

      {error && <p className={styles.errorBanner}>{error}</p>}

      {tasks.length === 0 ? (
        <div className={styles.empty}>
          <p>No tasks yet.</p>
          <Link to="/tasks/new" className={styles.addBtn}>Create first task</Link>
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Task Name</th>
                <th>Staff Group</th>
                <th>Due</th>
                <th>Type</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => {
                const group = groups.find((g) => g.id === task.staffGroupId);
                return (
                  <tr key={task.id}>
                    <td>{task.name}</td>
                    <td className={styles.muted}>{group?.name ?? '—'}</td>
                    <td className={styles.muted}>{formatDue(task)}</td>
                    <td>
                      <span className={task.dueType === 'fixed' ? styles.badgeFixed : styles.badgeDepend}>
                        {task.dueType}
                      </span>
                    </td>
                    <td className={styles.actions}>
                      <Link to={`/tasks/${task.id}/edit`} className={styles.editBtn}>Edit</Link>
                      <button
                        className={styles.deleteBtn}
                        onClick={() => handleDelete(task.id)}
                        disabled={deletingId === task.id}
                      >
                        {deletingId === task.id ? '…' : 'Delete'}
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
