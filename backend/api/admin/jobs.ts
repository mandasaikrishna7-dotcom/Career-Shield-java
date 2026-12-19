import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { adminUpdateJobSchema } from '@backend/lib/validation';

export async function GET() {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;

  const jobs = await prisma.job.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      company: true,
      recruiter: { include: { user: { select: { fullName: true, email: true } } } },
      skills: true,
      _count: { select: { applications: true } },
    },
  });

  return NextResponse.json({ jobs });
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = adminUpdateJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid job status update' },
        { status: 400 }
      );
    }

    const updated = await prisma.job.update({
      where: { id: parsed.data.jobId },
      data: { status: parsed.data.status },
    });

    return NextResponse.json({ job: updated });
  } catch (error) {
    console.error('Admin update job error:', error);
    return NextResponse.json({ error: 'Job not found or update failed' }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;

  const url = new URL(request.url);
  const jobId = url.searchParams.get('jobId');
  if (!jobId) return NextResponse.json({ error: 'jobId is required' }, { status: 400 });

  await prisma.job.delete({ where: { id: jobId } });
  return NextResponse.json({ ok: true });
}
