import { Suspense } from 'react';
import ProfileSettingsPage from '@frontend/pages/settings';

export default function StudentSettingsRoute() {
  return (
    <Suspense fallback={null}>
      <ProfileSettingsPage forcedRole='STUDENT' />
    </Suspense>
  );
}
