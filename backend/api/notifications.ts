import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { getSessionUser, resolveRequestedRole } from '@backend/lib/auth';

export async function GET(request: Request) {
  const preferredRole = resolveRequestedRole(request);
  const user = await getSessionUser(preferredRole);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id, isRead: false },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });

  return NextResponse.json({ notifications });
}

export async function PATCH(request: Request) {
  const preferredRole = resolveRequestedRole(request);
  const user = await getSessionUser(preferredRole);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  if (body.id) {
    await prisma.notification.updateMany({
      where: { id: String(body.id), userId: user.id },
      data: { isRead: true },
    });
  } else {
    await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
  }

  return NextResponse.json({ ok: true });
}
