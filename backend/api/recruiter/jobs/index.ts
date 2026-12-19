import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { createJobSchema } from '@backend/lib/validation';

export async function GET() {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  const recruiter = await prisma.recruiterProfile.findUnique({ where: { userId: user.id } });
  if (!recruiter && user.role !== 'ADMIN') {
    return NextResponse.json({ jobs: [] });
  }

  const jobs = await prisma.job.findMany({
    where: user.role === 'ADMIN' ? {} : { recruiterId: recruiter!.id },
    include: {
      company: true,
      skills: true,
      _count: { select: { applications: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ jobs });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = createJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid job data' },
        { status: 400 }
      );
    }

    const recruiter = await prisma.recruiterProfile.findUnique({ where: { userId: user.id } });
    if (!recruiter) {
      return NextResponse.json({ error: 'Recruiter profile is required to post jobs' }, { status: 400 });
    }

    const { skills, ...jobData } = parsed.data;
    const uniqueSkills = Array.from(
      new Map(skills.map((s) => [s.skillName.trim().toLowerCase(), s])).values()
    );

    const job = await prisma.job.create({
      data: {
        ...jobData,
        recruiterId: recruiter.id,
        companyId: recruiter.companyId,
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

    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    console.error('Create job error:', error);
    return NextResponse.json({ error: 'Failed to create job posting' }, { status: 500 });
  }
}
