import LandingPage from '@frontend/pages/LandingPage';
import { getPlatformStats } from '@backend/lib/stats';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const stats = await getPlatformStats();
  return <LandingPage stats={stats} />;
}
