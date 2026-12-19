import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { JobForm } from '@frontend/components/recruiter/JobForm';

export default function CreateJobPage() {
  return (
    <DashboardShell
      role='RECRUITER'
      title='Create Job Opening'
      subtitle='Publish a role with required and optional skills for intelligent candidate matching.'
    >
      <JobForm />
    </DashboardShell>
  );
}
