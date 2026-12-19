import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { callSkillGapAnalyzer } from '@backend/lib/ai-client';
import type { JobSkillInput } from '@backend/lib/matching';

const CAREER_TRACKS: Record<string, JobSkillInput[]> = {
  'Full Stack Developer': [
    { skillName: 'HTML', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'MEDIUM' },
    { skillName: 'CSS', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'MEDIUM' },
    { skillName: 'JavaScript', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'TypeScript', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'React', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'Node.js', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'Express.js', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'PostgreSQL', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'REST APIs', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'Docker', requirementType: 'OPTIONAL', category: 'TOOL', priority: 'MEDIUM' },
  ],
  'AI / Machine Learning Engineer': [
    { skillName: 'Python', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'SQL', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'PostgreSQL', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'MEDIUM' },
    { skillName: 'FastAPI', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'Pandas', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'Scikit-Learn', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'NLP', requirementType: 'OPTIONAL', category: 'TECHNICAL', priority: 'MEDIUM' },
    { skillName: 'Docker', requirementType: 'REQUIRED', category: 'TOOL', priority: 'MEDIUM' },
  ],
  'Cloud & DevOps Engineer': [
    { skillName: 'Linux', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'Git', requirementType: 'REQUIRED', category: 'TOOL', priority: 'HIGH' },
    { skillName: 'Docker', requirementType: 'REQUIRED', category: 'TOOL', priority: 'HIGH' },
    { skillName: 'Kubernetes', requirementType: 'REQUIRED', category: 'TOOL', priority: 'HIGH' },
    { skillName: 'AWS', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
    { skillName: 'CI/CD', requirementType: 'REQUIRED', category: 'TOOL', priority: 'MEDIUM' },
    { skillName: 'Python', requirementType: 'OPTIONAL', category: 'TECHNICAL', priority: 'LOW' },
  ],
};

export async function GET(request: Request) {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  const url = new URL(request.url);
  const jobId = url.searchParams.get('jobId');
  const track = url.searchParams.get('track');

  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile && user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
  }

  const existingSkills = profile ? [...profile.technicalSkills, ...profile.softSkills] : [];

  let targetTitle = track || profile?.targetRole || 'Full Stack Developer';
  let requiredSkills: JobSkillInput[] = CAREER_TRACKS[targetTitle] ?? CAREER_TRACKS['Full Stack Developer'];

  if (jobId) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: { skills: true, company: true },
    });
    if (job) {
      targetTitle = `${job.title} (${job.company.name})`;
      requiredSkills = job.skills.map((s) => ({
        skillName: s.skillName,
        requirementType: s.requirementType,
        category: s.category,
        priority: s.priority,
      }));
    }
  }

  const analysis = await callSkillGapAnalyzer(existingSkills, requiredSkills, targetTitle);

  // Enrich roadmap steps with curated DB LearningResources when available
  const dbResources = await prisma.learningResource.findMany({
    where: {
      skillName: { in: analysis.missingSkills.length ? analysis.missingSkills : ['__none__'] },
    },
    orderBy: { sequenceOrder: 'asc' },
  });

  const resourceMap = new Map(dbResources.map((r) => [r.skillName.toLowerCase(), r]));
  const enrichedRoadmap = (analysis.roadmap ?? []).map((step: Record<string, unknown>) => {
    const skillName = String(step.skillName ?? '');
    const dbRes = resourceMap.get(skillName.toLowerCase());
    if (!dbRes) return step;
    return {
      ...step,
      title: dbRes.title,
      provider: dbRes.provider,
      url: dbRes.url,
      difficulty: dbRes.difficulty,
      importance: dbRes.importance,
      topics: dbRes.topics,
      estimatedHours: dbRes.estimatedHours,
      description: dbRes.description,
    };
  });

  const activeJobs = await prisma.job.findMany({
    where: { status: 'ACTIVE' },
    select: { id: true, title: true, company: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({
    ...analysis,
    roadmap: enrichedRoadmap,
    availableTracks: Object.keys(CAREER_TRACKS),
    availableJobs: activeJobs.map((j) => ({ id: j.id, label: `${j.title} — ${j.company.name}` })),
  });
}
