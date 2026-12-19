import { NextResponse } from 'next/server';
import { clearSessionCookie, resolveRequestedRole } from '@backend/lib/auth';
import { parseAppRole } from '@backend/lib/session';

export async function POST(request: Request) {
  let targetRole = resolveRequestedRole(request);

  if (!targetRole) {
    const body = await request.json().catch(() => ({}));
    targetRole = parseAppRole(typeof body?.role === 'string' ? body.role.toUpperCase() : null);
  }

  await clearSessionCookie(targetRole ?? undefined);
  return NextResponse.json({ ok: true, clearedRole: targetRole ?? 'ALL' });
}
