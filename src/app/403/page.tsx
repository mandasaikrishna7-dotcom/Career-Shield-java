import { Suspense } from 'react';
import ForbiddenPage from '@frontend/pages/forbidden';

export default function ForbiddenRoute() {
  return (
    <Suspense fallback={null}>
      <ForbiddenPage />
    </Suspense>
  );
}
