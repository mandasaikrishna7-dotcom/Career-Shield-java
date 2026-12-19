import { PersistentDashboardLayout } from '@frontend/components/layout/DashboardShell';

export default function RecruiterLayout({ children }: { children: React.ReactNode }) {
  return <PersistentDashboardLayout role='RECRUITER'>{children}</PersistentDashboardLayout>;
}
