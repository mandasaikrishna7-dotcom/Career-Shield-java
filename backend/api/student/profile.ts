import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { studentProfileUpdateSchema } from '@backend/lib/validation';

export async function GET() {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: user.id },
    include: {
      resumes: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: { extractedSkills: true },
      },
      _count: {
        select: { applications: true, savedJobs: true, resumes: true },
      },
    },
  });

  return NextResponse.json({
    user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
    profile,
  });
}

export async function PUT(request: Request) {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = studentProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid profile update data' },
        { status: 400 }
      );
    }

    const { fullName, ...profileFields } = parsed.data;

    if (fullName) {
      await prisma.user.update({
        where: { id: user.id },
        data: { fullName },
      });
    }

    const updatedProfile = await prisma.studentProfile.upsert({
      where: { userId: user.id },
      update: profileFields,
      create: {
        userId: user.id,
        ...profileFields,
      },
    });

    return NextResponse.json({ profile: updatedProfile });
  } catch (error) {
    console.error('Update student profile error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
