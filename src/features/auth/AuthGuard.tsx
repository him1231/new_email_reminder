import { Navigate, Outlet } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '@/services/firebase';
import { useAuth } from '@/hooks/useAuth';
import styles from './AuthGuard.module.css';

export function AuthGuard() {
  const { status, user } = useAuth();

  if (status === 'loading') {
    return (
      <div className={styles.center}>
        <div className={styles.spinner} aria-label="Checking authentication…" />
        <p className={styles.message}>Checking access…</p>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  if (status === 'unauthorized') {
    return (
      <div className={styles.center}>
        <div className={styles.deniedCard}>
          <h1 className={styles.deniedTitle}>Access Denied</h1>
          <p className={styles.deniedText}>
            The account <strong>{user?.email}</strong> is not authorised to access this application.
            <br />
            Contact the administrator to be added to the allowlist.
          </p>
          <button
            className={styles.signOutBtn}
            onClick={() => signOut(auth)}
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
