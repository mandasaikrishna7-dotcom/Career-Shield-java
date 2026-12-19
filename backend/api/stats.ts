import { NextResponse } from 'next/server';
import { getPlatformStats } from '@backend/lib/stats';

export async function GET() {
  const stats = await getPlatformStats();
  return NextResponse.json(stats);
}
