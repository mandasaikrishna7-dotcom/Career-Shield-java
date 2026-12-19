import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { adminUpdateUserSchema } from '@backend/lib/validation';

export async function GET() {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      createdAt: true,
      studentProfile: { select: { university: true, graduationYear: true, targetRole: true } },
      recruiterProfile: { select: { jobTitle: true, company: { select: { name: true } } } },
    },
  });

  return NextResponse.json({ users });
}

export async function PATCH(request: Request) {
  const { user, errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid user update' },
        { status: 400 }
      );
    }

    const { userId, isActive, role } = parsed.data;
    if (userId === user.id && isActive === false) {
      return NextResponse.json({ error: 'Cannot deactivate your own admin account' }, { status: 400 });
    }
    if (userId === user.id && role && role !== 'ADMIN') {
      return NextResponse.json({ error: 'Cannot change your own admin role' }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(typeof isActive === 'boolean' ? { isActive } : {}),
        ...(role ? { role } : {}),
      },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('Admin update user error:', error);
    return NextResponse.json({ error: 'User not found or update failed' }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const { user, errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse || !user) return errorResponse!;

  const url = new URL(request.url);
  const userId = url.searchParams.get('userId');
  if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  if (userId === user.id) {
    return NextResponse.json({ error: 'Cannot delete your own admin account' }, { status: 400 });
  }

  await prisma.user.delete({ where: { id: userId } });
  return NextResponse.json({ ok: true });
}
