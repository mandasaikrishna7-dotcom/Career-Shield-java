import { Suspense } from 'react';
import SkillGapPage from '@frontend/pages/student/skill-gap';

export default function StudentSkillGapRoute() {
  return (
    <Suspense fallback={null}>
      <SkillGapPage />
    </Suspense>
  );
}
