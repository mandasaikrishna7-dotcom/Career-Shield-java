import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { applyJobSchema } from '@backend/lib/validation';
import { callJobMatcher } from '@backend/lib/ai-client';

export async function GET() {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return NextResponse.json({ applications: [] });

  const applications = await prisma.application.findMany({
    where: { studentId: profile.id },
    orderBy: { appliedAt: 'desc' },
    include: {
      job: {
        include: { company: true },
      },
    },
  });

  return NextResponse.json({ applications });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = applyJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid application' }, { status: 400 });
    }

    const { jobId, coverNote } = parsed.data;
    const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
    if (!profile) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
    }

    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: { skills: true, recruiter: true, company: true },
    });

    if (!job || job.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'This job posting is no longer active' }, { status: 404 });
    }

    const existing = await prisma.application.findUnique({
      where: { jobId_studentId: { jobId, studentId: profile.id } },
    });
    if (existing) {
      return NextResponse.json({ error: 'You have already applied to this job' }, { status: 409 });
    }

    const [match] = await callJobMatcher(
      {
        degree: profile.degree,
        technicalSkills: profile.technicalSkills,
        softSkills: profile.softSkills,
        certifications: profile.certifications,
        projects: profile.projects,
        workExperience: profile.workExperience,
      },
      [
        {
          id: job.id,
          title: job.title,
          minEducation: job.minEducation,
          minExperienceYrs: job.minExperienceYrs,
          skills: job.skills.map((s) => ({
            skillName: s.skillName,
            requirementType: s.requirementType,
            category: s.category,
            priority: s.priority,
          })),
        },
      ]
    );

    const application = await prisma.application.create({
      data: {
        jobId: job.id,
        studentId: profile.id,
        status: 'APPLIED',
        matchScore: match?.matchScore ?? 0,
        matchedSkills: match?.matchedSkills ?? [],
        missingSkills: match?.missingSkills ?? [],
        matchExplanation: match?.explanation ?? '',
        coverNote,
      },
      include: {
        job: { include: { company: true } },
      },
    });

    await prisma.notification.create({
      data: {
        userId: job.recruiter.userId,
        title: 'New Candidate Application',
        message: `${user.fullName} applied for ${job.title} (${application.matchScore}% match).`,
        type: 'INFO',
        link: '/recruiter/applicants',
      },
    });

    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    console.error('Apply job error:', error);
    return NextResponse.json({ error: 'Failed to submit application' }, { status: 500 });
  }
}
