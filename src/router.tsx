import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthGuard } from './features/auth/AuthGuard';
import { PageLayout } from './components/layout/PageLayout';
import { LoginPage } from './features/auth/LoginPage';

// Lazy-loaded page components — keeps the initial bundle small
const StaffGroupList = lazy(() =>
  import('./features/staffGroups/StaffGroupList').then((m) => ({ default: m.StaffGroupList }))
);
const StaffGroupForm = lazy(() =>
  import('./features/staffGroups/StaffGroupForm').then((m) => ({ default: m.StaffGroupForm }))
);
const StaffList = lazy(() =>
  import('./features/staff/StaffList').then((m) => ({ default: m.StaffList }))
);
const StaffForm = lazy(() =>
  import('./features/staff/StaffForm').then((m) => ({ default: m.StaffForm }))
);
const TaskList = lazy(() =>
  import('./features/tasks/TaskList').then((m) => ({ default: m.TaskList }))
);
const TaskForm = lazy(() =>
  import('./features/tasks/TaskForm').then((m) => ({ default: m.TaskForm }))
);
const TemplateList = lazy(() =>
  import('./features/templates/TemplateList').then((m) => ({ default: m.TemplateList }))
);
const TemplateForm = lazy(() =>
  import('./features/templates/TemplateForm').then((m) => ({ default: m.TemplateForm }))
);
const RuleList = lazy(() =>
  import('./features/rules/RuleList').then((m) => ({ default: m.RuleList }))
);
const RuleForm = lazy(() =>
  import('./features/rules/RuleForm').then((m) => ({ default: m.RuleForm }))
);
const EmailQueuePage = lazy(() =>
  import('./features/emailQueue/EmailQueuePage').then((m) => ({ default: m.EmailQueuePage }))
);

export function AppRouter() {
  return (
    <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}><div style={{ width: 28, height: 28, border: '3px solid #e5e7eb', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} /></div>}>
      <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<AuthGuard />}>
        <Route element={<PageLayout />}>
          <Route index element={<Navigate to="/staff-groups" replace />} />

          <Route path="staff-groups">
            <Route index element={<StaffGroupList />} />
            <Route path="new" element={<StaffGroupForm />} />
            <Route path=":id/edit" element={<StaffGroupForm />} />
          </Route>

          <Route path="staff">
            <Route index element={<StaffList />} />
            <Route path="new" element={<StaffForm />} />
            <Route path=":id/edit" element={<StaffForm />} />
          </Route>

          <Route path="tasks">
            <Route index element={<TaskList />} />
            <Route path="new" element={<TaskForm />} />
            <Route path=":id/edit" element={<TaskForm />} />
          </Route>

          <Route path="templates">
            <Route index element={<TemplateList />} />
            <Route path="new" element={<TemplateForm />} />
            <Route path=":id/edit" element={<TemplateForm />} />
          </Route>

          <Route path="rules">
            <Route index element={<RuleList />} />
            <Route path="new" element={<RuleForm />} />
            <Route path=":id/edit" element={<RuleForm />} />
          </Route>

          <Route path="email-queue" element={<EmailQueuePage />} />

          <Route path="*" element={<Navigate to="/staff-groups" replace />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
  );
}
