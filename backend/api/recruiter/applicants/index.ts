import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';

export async function GET(request: Request) {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  const url = new URL(request.url);
  const jobId = url.searchParams.get('jobId');

  const recruiter = await prisma.recruiterProfile.findUnique({ where: { userId: user.id } });
  if (!recruiter && user.role !== 'ADMIN') {
    return NextResponse.json({ applicants: [] });
  }

  const applications = await prisma.application.findMany({
    where: {
      ...(jobId ? { jobId } : {}),
      ...(user.role !== 'ADMIN' ? { job: { recruiterId: recruiter!.id } } : {}),
    },
    include: {
      job: {
        include: { company: true, skills: true },
      },
      student: {
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          resumes: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { extractedSkills: true },
          },
        },
      },
    },
    orderBy: [{ matchScore: 'desc' }, { appliedAt: 'desc' }],
  });

  return NextResponse.json({ applicants: applications });
}
