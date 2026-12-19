import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';

export async function GET() {
  const { errorResponse } = await requireRole(['ADMIN']);
  if (errorResponse) return errorResponse;

  const [
    totalStudents,
    totalRecruiters,
    totalCompanies,
    totalJobs,
    activeJobs,
    totalApplications,
    totalResumes,
    applicationsByStatus,
    recentApplications,
    companies,
    topSkillsRaw,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.user.count({ where: { role: 'RECRUITER' } }),
    prisma.company.count(),
    prisma.job.count(),
    prisma.job.count({ where: { status: 'ACTIVE' } }),
    prisma.application.count(),
    prisma.resume.count(),
    prisma.application.groupBy({
      by: ['status'],
      _count: { status: true },
    }),
    prisma.application.findMany({
      take: 10,
      orderBy: { appliedAt: 'desc' },
      include: {
        job: { select: { title: true, company: { select: { name: true } } } },
        student: { select: { user: { select: { fullName: true } } } },
      },
    }),
    prisma.company.findMany({
      include: { _count: { select: { jobs: true, recruiters: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.jobSkill.groupBy({
      by: ['skillName'],
      _count: { skillName: true },
      orderBy: { _count: { skillName: 'desc' } },
      take: 8,
    }),
  ]);

  return NextResponse.json({
    metrics: {
      totalStudents,
      totalRecruiters,
      totalCompanies,
      totalJobs,
      activeJobs,
      totalApplications,
      totalResumes,
    },
    applicationsByStatus: applicationsByStatus.map((row) => ({
      status: row.status,
      count: row._count.status,
    })),
    topDemandedSkills: topSkillsRaw.map((s) => ({
      skill: s.skillName,
      demandCount: s._count.skillName,
    })),
    companies,
    recentApplications,
  });
}
