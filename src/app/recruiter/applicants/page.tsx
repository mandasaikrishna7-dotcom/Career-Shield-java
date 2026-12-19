import { Suspense } from 'react';
import ManageApplicantsPage from '@frontend/pages/recruiter/applicants';

export default function RecruiterApplicantsRoute() {
  return (
    <Suspense fallback={null}>
      <ManageApplicantsPage />
    </Suspense>
  );
}
