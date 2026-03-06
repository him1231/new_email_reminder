import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import styles from './PageLayout.module.css';

export function PageLayout() {
  return (
    <div className={styles.layout}>
      <Sidebar />
      <main className={styles.main}>
        <div className={styles.content}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
