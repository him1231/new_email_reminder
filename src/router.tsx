import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthGuard } from './features/auth/AuthGuard';
import { PageLayout } from './components/layout/PageLayout';
import { LoginPage } from './features/auth/LoginPage';
import { StaffGroupList } from './features/staffGroups/StaffGroupList';
import { StaffGroupForm } from './features/staffGroups/StaffGroupForm';
import { StaffList } from './features/staff/StaffList';
import { StaffForm } from './features/staff/StaffForm';
import { TaskList } from './features/tasks/TaskList';
import { TaskForm } from './features/tasks/TaskForm';
import { TemplateList } from './features/templates/TemplateList';
import { TemplateForm } from './features/templates/TemplateForm';
import { RuleList } from './features/rules/RuleList';
import { RuleForm } from './features/rules/RuleForm';
import { EmailQueuePage } from './features/emailQueue/EmailQueuePage';

export function AppRouter() {
  return (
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
  );
}
