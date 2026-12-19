import { Suspense } from 'react';
import RecruiterLoginPage from '@frontend/pages/login/recruiter';

export default function RecruiterLoginRoute() {
  return (
    <Suspense fallback={null}>
      <RecruiterLoginPage />
    </Suspense>
  );
}
