import { Suspense } from 'react';
import ProfileSettingsPage from '@frontend/pages/settings';

export default function SettingsRoute() {
  return (
    <Suspense fallback={null}>
      <ProfileSettingsPage />
    </Suspense>
  );
}
