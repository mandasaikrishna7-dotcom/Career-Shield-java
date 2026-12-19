import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { createJobSchema, jobStatusEnum } from '@backend/lib/validation';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const job = await prisma.job.findUnique({
    where: { id },
    include: { company: true, skills: true, recruiter: true },
  });

  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  if (user.role !== 'ADMIN' && job.recruiter.userId !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({ job });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const existing = await prisma.job.findUnique({
    where: { id },
    include: { recruiter: true },
  });
  if (!existing) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  if (user.role !== 'ADMIN' && existing.recruiter.userId !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  if (body.status !== undefined && Object.keys(body).length === 1) {
    const statusParsed = jobStatusEnum.safeParse(body.status);
    if (!statusParsed.success) {
      return NextResponse.json({ error: 'Invalid job status' }, { status: 400 });
    }
    const updated = await prisma.job.update({
      where: { id },
      data: { status: statusParsed.data },
      include: { company: true, skills: true },
    });
    return NextResponse.json({ job: updated });
  }

  const parsed = createJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid job data' }, { status: 400 });
  }

  const { skills, ...jobData } = parsed.data;
  const uniqueSkills = Array.from(
    new Map(skills.map((s) => [s.skillName.trim().toLowerCase(), s])).values()
  );

  const updated = await prisma.$transaction(async (tx) => {
    await tx.jobSkill.deleteMany({ where: { jobId: id } });
    return tx.job.update({
      where: { id },
      data: {
        ...jobData,
        ...(body.status ? { status: body.status } : {}),
        skills: {
          create: uniqueSkills.map((s) => ({
            skillName: s.skillName.trim(),
            requirementType: s.requirementType,
            category: s.category,
            priority: s.priority,
          })),
        },
      },
      include: { company: true, skills: true },
    });
  });

  return NextResponse.json({ job: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const existing = await prisma.job.findUnique({
    where: { id },
    include: { recruiter: true },
  });
  if (!existing) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  if (user.role !== 'ADMIN' && existing.recruiter.userId !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  await prisma.job.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
