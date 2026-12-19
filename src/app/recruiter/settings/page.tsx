import { Suspense } from 'react';
import ProfileSettingsPage from '@frontend/pages/settings';

export default function RecruiterSettingsRoute() {
  return (
    <Suspense fallback={null}>
      <ProfileSettingsPage forcedRole='RECRUITER' />
    </Suspense>
  );
}
