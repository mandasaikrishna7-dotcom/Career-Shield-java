import { Suspense } from 'react';
import StudentLoginPage from '@frontend/pages/login/student';

export default function StudentLoginRoute() {
  return (
    <Suspense fallback={null}>
      <StudentLoginPage />
    </Suspense>
  );
}
