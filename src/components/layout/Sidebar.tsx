import { NavLink } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '@/services/firebase';
import { useAuth } from '@/hooks/useAuth';
import styles from './Sidebar.module.css';

const NAV_ITEMS = [
  { to: '/staff-groups', label: 'Staff Groups', icon: '🏢' },
  { to: '/staff', label: 'Staff', icon: '👥' },
  { to: '/tasks', label: 'Group Tasks', icon: '📋' },
  { to: '/templates', label: 'Email Templates', icon: '✉️' },
  { to: '/rules', label: 'Rules', icon: '⚙️' },
  { to: '/email-queue', label: 'Email Queue', icon: '📤' },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ isOpen = true, onClose }: SidebarProps) {
  const { user } = useAuth();

  return (
    <>
      {/* Mobile overlay/backdrop */}
      {isOpen && (
        <div
          className={styles.overlay}
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.header}>
          <span className={styles.logo}>📧</span>
          <span className={styles.appName}>Email Reminder</span>
          {/* Close button — mobile only */}
          <button
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <nav className={styles.nav} aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                [styles.navItem, isActive ? styles.navItemActive : ''].join(' ')
              }
            >
              <span className={styles.navIcon} aria-hidden="true">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className={styles.footer}>
          {user?.email && (
            <p className={styles.userEmail} title={user.email}>{user.email}</p>
          )}
          <button
            className={styles.signOutBtn}
            onClick={() => signOut(auth)}
          >
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
