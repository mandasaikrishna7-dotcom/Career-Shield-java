import { PersistentDashboardLayout } from '@frontend/components/layout/DashboardShell';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <PersistentDashboardLayout role='STUDENT'>{children}</PersistentDashboardLayout>;
}
