import { Suspense } from 'react';
import AdminLoginPage from '@frontend/pages/login/admin';

export default function AdminLoginRoute() {
  return (
    <Suspense fallback={null}>
      <AdminLoginPage />
    </Suspense>
  );
}
