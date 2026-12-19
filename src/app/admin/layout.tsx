import { PersistentDashboardLayout } from '@frontend/components/layout/DashboardShell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <PersistentDashboardLayout role='ADMIN'>{children}</PersistentDashboardLayout>;
}
