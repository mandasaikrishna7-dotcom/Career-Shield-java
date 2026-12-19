import { Suspense } from 'react';
import ProfileSettingsPage from '@frontend/pages/settings';

export default function AdminSettingsRoute() {
  return (
    <Suspense fallback={null}>
      <ProfileSettingsPage forcedRole='ADMIN' />
    </Suspense>
  );
}
