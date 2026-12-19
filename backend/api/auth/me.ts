import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser, resolveRequestedRole } from '@backend/lib/auth';
import { prisma } from '@backend/lib/prisma';

const updateMeSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
});

export async function GET(request: Request) {
  const preferredRole = resolveRequestedRole(request);
  const user = await getSessionUser(preferredRole);
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const preferredRole = resolveRequestedRole(request);
  const user = await getSessionUser(preferredRole);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = updateMeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid account data' },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { fullName: parsed.data.fullName },
      select: { id: true, email: true, fullName: true, role: true },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('Update account error:', error);
    return NextResponse.json({ error: 'Failed to update account' }, { status: 500 });
  }
}
