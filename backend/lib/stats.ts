import { prisma } from '@backend/lib/prisma';

export interface PlatformStats {
  students: number;
  activeJobs: number;
  companies: number;
  resumesAnalyzed: number;
  applications: number;
}

export async function getPlatformStats(): Promise<PlatformStats> {
  try {
    const [students, activeJobs, companies, resumesAnalyzed, applications] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT', isActive: true } }),
      prisma.job.count({ where: { status: 'ACTIVE' } }),
      prisma.company.count(),
      prisma.resume.count(),
      prisma.application.count(),
    ]);
    return { students, activeJobs, companies, resumesAnalyzed, applications };
  } catch {
    return { students: 0, activeJobs: 0, companies: 0, resumesAnalyzed: 0, applications: 0 };
  }
}
