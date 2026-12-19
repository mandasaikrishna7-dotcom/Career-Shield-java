import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { callJobMatcher } from '@backend/lib/ai-client';

export async function GET(request: Request) {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  const url = new URL(request.url);
  const query = url.searchParams.get('q')?.trim().toLowerCase() || '';
  const workMode = url.searchParams.get('workMode')?.trim() || '';

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: user.id },
    include: {
      savedJobs: { select: { jobId: true } },
      applications: { select: { jobId: true, status: true } },
    },
  });

  if (!profile && user.role !== 'ADMIN') {
    return NextResponse.json({ jobs: [] });
  }

  const jobs = await prisma.job.findMany({
    where: {
      status: 'ACTIVE',
      ...(workMode && workMode !== 'ALL' ? { workMode } : {}),
    },
    include: {
      company: true,
      skills: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const filteredJobs = query
    ? jobs.filter(
        (j) =>
          j.title.toLowerCase().includes(query) ||
          j.company.name.toLowerCase().includes(query) ||
          j.location.toLowerCase().includes(query) ||
          j.skills.some((s) => s.skillName.toLowerCase().includes(query))
      )
    : jobs;

  const matches = await callJobMatcher(
    {
      degree: profile?.degree ?? null,
      technicalSkills: profile?.technicalSkills ?? [],
      softSkills: profile?.softSkills ?? [],
      certifications: profile?.certifications ?? [],
      projects: profile?.projects ?? [],
      workExperience: profile?.workExperience ?? [],
    },
    filteredJobs.map((j) => ({
      id: j.id,
      title: j.title,
      minEducation: j.minEducation,
      minExperienceYrs: j.minExperienceYrs,
      skills: j.skills.map((s) => ({
        skillName: s.skillName,
        requirementType: s.requirementType,
        category: s.category,
        priority: s.priority,
      })),
    }))
  );

  const matchMap = new Map(matches.map((m) => [m.jobId, m]));
  const savedSet = new Set((profile?.savedJobs ?? []).map((s) => s.jobId));
  const appMap = new Map((profile?.applications ?? []).map((a) => [a.jobId, a.status]));

  const enriched = filteredJobs
    .map((job) => {
      const match = matchMap.get(job.id);
      return {
        id: job.id,
        title: job.title,
        description: job.description,
        location: job.location,
        workMode: job.workMode,
        employmentType: job.employmentType,
        experienceLevel: job.experienceLevel,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        currency: job.currency,
        createdAt: job.createdAt,
        company: {
          id: job.company.id,
          name: job.company.name,
          industry: job.company.industry,
          location: job.company.location,
        },
        requiredSkills: job.skills.map((s) => ({
          skillName: s.skillName,
          requirementType: s.requirementType,
          category: s.category,
        })),
        matchScore: match?.matchScore ?? 0,
        matchedSkills: match?.matchedSkills ?? [],
        missingSkills: match?.missingSkills ?? [],
        breakdown: match?.breakdown,
        explanation: match?.explanation ?? '',
        isSaved: savedSet.has(job.id),
        applicationStatus: appMap.get(job.id) ?? null,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  return NextResponse.json({ jobs: enriched });
}
