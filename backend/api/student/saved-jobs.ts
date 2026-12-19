import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { callJobMatcher } from '@backend/lib/ai-client';

export async function GET() {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return NextResponse.json({ savedJobs: [] });

  const saved = await prisma.savedJob.findMany({
    where: { studentId: profile.id },
    orderBy: { savedAt: 'desc' },
    include: {
      job: {
        include: { company: true, skills: true },
      },
    },
  });

  const matches = await callJobMatcher(
    {
      degree: profile.degree,
      technicalSkills: profile.technicalSkills,
      softSkills: profile.softSkills,
      certifications: profile.certifications,
      projects: profile.projects,
      workExperience: profile.workExperience,
    },
    saved.map((s) => ({
      id: s.job.id,
      title: s.job.title,
      minEducation: s.job.minEducation,
      minExperienceYrs: s.job.minExperienceYrs,
      skills: s.job.skills.map((sk) => ({
        skillName: sk.skillName,
        requirementType: sk.requirementType,
        category: sk.category,
        priority: sk.priority,
      })),
    }))
  );
  const matchMap = new Map(matches.map((m) => [m.jobId, m]));

  const applications = await prisma.application.findMany({
    where: { studentId: profile.id },
    select: { jobId: true, status: true },
  });
  const appMap = new Map(applications.map((a) => [a.jobId, a.status]));

  return NextResponse.json({
    savedJobs: saved.map((s) => ({
      id: s.id,
      savedAt: s.savedAt,
      job: {
        ...s.job,
        matchScore: matchMap.get(s.job.id)?.matchScore ?? 0,
        matchedSkills: matchMap.get(s.job.id)?.matchedSkills ?? [],
        missingSkills: matchMap.get(s.job.id)?.missingSkills ?? [],
        explanation: matchMap.get(s.job.id)?.explanation ?? '',
        applicationStatus: appMap.get(s.job.id) ?? null,
      },
    })),
  });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  const { jobId } = await request.json();
  if (!jobId) return NextResponse.json({ error: 'jobId is required' }, { status: 400 });

  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });

  await prisma.savedJob.upsert({
    where: { jobId_studentId: { jobId, studentId: profile.id } },
    update: {},
    create: { jobId, studentId: profile.id },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  const url = new URL(request.url);
  const jobId = url.searchParams.get('jobId');
  if (!jobId) return NextResponse.json({ error: 'jobId is required' }, { status: 400 });

  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });

  await prisma.savedJob.deleteMany({
    where: { jobId, studentId: profile.id },
  });

  return NextResponse.json({ ok: true });
}
