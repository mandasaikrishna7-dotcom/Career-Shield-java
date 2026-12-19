import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { updateApplicationStatusSchema } from '@backend/lib/validation';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateApplicationStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid status' }, { status: 400 });
    }

    const existing = await prisma.application.findUnique({
      where: { id },
      include: {
        job: { include: { recruiter: true, company: true } },
        student: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }

    if (user.role !== 'ADMIN' && existing.job.recruiter.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const updated = await prisma.application.update({
      where: { id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.recruiterNotes !== undefined ? { recruiterNotes: parsed.data.recruiterNotes } : {}),
      },
    });

    const readableStatus = parsed.data.status.replace(/_/g, ' ').toLowerCase();
    await prisma.notification.create({
      data: {
        userId: existing.student.userId,
        title: `Application Status Updated: ${existing.job.title}`,
        message: `${existing.job.company.name} updated your application status to ${readableStatus}.`,
        type: parsed.data.status === 'REJECTED' ? 'WARNING' : 'SUCCESS',
        link: '/student/applications',
      },
    });

    return NextResponse.json({ application: updated });
  } catch (error) {
    console.error('Update application status error:', error);
    return NextResponse.json({ error: 'Failed to update application status' }, { status: 500 });
  }
}
