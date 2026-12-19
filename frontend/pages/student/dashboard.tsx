'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { SkillRadarMap } from '@frontend/components/ui/skill-radar-map';

interface DashboardData {
  profile: {
    fullName?: string;
    university?: string;
    degree?: string;
    targetRole?: string;
    technicalSkills: string[];
    softSkills: string[];
    resumes: Array<{
      qualityScore: number;
      fileName: string;
      missingSkills: string[];
      createdAt: string;
    }>;
    _count: { applications: number; savedJobs: number; resumes: number };
  } | null;
  user: { fullName: string; email: string } | null;
}

interface RecommendedJob {
  id: string;
  title: string;
  location: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  company: { name: string };
}

export default function StudentDashboardPage() {
  const cachedProfile = getCached<DashboardData>('student:dashboard:profile');
  const cachedJobs = getCached<RecommendedJob[]>('student:dashboard:jobs');
  const [data, setData] = useState<DashboardData | null>(cachedProfile ?? null);
  const [jobs, setJobs] = useState<RecommendedJob[]>(cachedJobs ?? []);
  const [loading, setLoading] = useState(!(cachedProfile && cachedJobs));

  useEffect(() => {
    Promise.all([
      fetch('/api/student/profile').then((r) => r.json()),
      fetch('/api/student/jobs').then((r) => r.json()),
    ])
      .then(([profileRes, jobsRes]) => {
        const nextJobs = jobsRes.jobs ?? [];
        setCached('student:dashboard:profile', profileRes);
        setCached('student:dashboard:jobs', nextJobs);
        setData(profileRes);
        setJobs(nextJobs);
      })
      .finally(() => setLoading(false));
  }, []);

  const latestResume = data?.profile?.resumes?.[0];
  const topJobs = jobs.slice(0, 4);
  const radarData = jobs.slice(0, 6).map((j) => ({
    subject: j.title.length > 16 ? j.title.slice(0, 16) + '…' : j.title,
    target: 80,
    actual: j.matchScore,
  }));

  return (
    <DashboardShell
      role='STUDENT'
      title={`Welcome back${data?.user?.fullName ? `, ${data.user.fullName.split(' ')[0]}` : ''}`}
      subtitle='Track your resume score, top AI-matched roles, and skill-gap readiness.'
    >
      {loading ? (
        <div className='flex h-64 items-center justify-center'>
          <Loader2 className='size-7 animate-spin text-[#FFD500]' />
        </div>
      ) : (
        <div className='space-y-6'>
          {/* KPI Row */}
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <Card className='border-t-2 border-t-[#FFD500]'>
              <CardContent className='pt-5'>
                <div className='flex items-center justify-between'>
                  <span className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Latest Resume Score</span>
                  <FileSearch className='size-4 text-[#FFD500]' />
                </div>
                <p className='mt-2 text-3xl font-bold text-[#F5F3EB]'>
                  {latestResume ? `${latestResume.qualityScore}/100` : '—'}
                </p>
                <p className='mt-1 truncate text-xs text-[#A5A5A5]'>
                  {latestResume ? latestResume.fileName : 'Upload a resume to score'}
                </p>
              </CardContent>
            </Card>

            <Card className='border-t-2 border-t-[#00C875]'>
              <CardContent className='pt-5'>
                <div className='flex items-center justify-between'>
                  <span className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Skills Verified</span>
                  <CheckCircle2 className='size-4 text-[#00C875]' />
                </div>
                <p className='mt-2 text-3xl font-bold text-[#00C875]'>
                  {(data?.profile?.technicalSkills.length ?? 0) + (data?.profile?.softSkills.length ?? 0)}
                </p>
                <p className='mt-1 text-xs text-[#A5A5A5]'>
                  {data?.profile?.technicalSkills.length ?? 0} technical · {data?.profile?.softSkills.length ?? 0} soft
                </p>
              </CardContent>
            </Card>

            <Card className='border-t-2 border-t-[#003CFF]'>
              <CardContent className='pt-5'>
                <div className='flex items-center justify-between'>
                  <span className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Top Job Match</span>
                  <Sparkles className='size-4 text-[#003CFF]' />
                </div>
                <p className='mt-2 text-3xl font-bold text-[#F5F3EB]'>
                  {topJobs[0] ? `${topJobs[0].matchScore}%` : '—'}
                </p>
                <p className='mt-1 truncate text-xs text-[#A5A5A5]'>
                  {topJobs[0] ? `${topJobs[0].title}` : 'No active jobs yet'}
                </p>
              </CardContent>
            </Card>

            <Card className='border-t-2 border-t-[#F52E9C]'>
              <CardContent className='pt-5'>
                <div className='flex items-center justify-between'>
                  <span className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Applications & Saved</span>
                  <ClipboardCheck className='size-4 text-[#F52E9C]' />
                </div>
                <p className='mt-2 text-3xl font-bold text-[#F52E9C]'>
                  {data?.profile?._count.applications ?? 0}
                </p>
                <p className='mt-1 text-xs text-[#A5A5A5]'>
                  {data?.profile?._count.savedJobs ?? 0} saved jobs bookmarked
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Chart + Quick Actions */}
          <div className='grid gap-6 lg:grid-cols-3'>
            <Card className='lg:col-span-2'>
              <CardHeader>
                <CardTitle>Job Match Compatibility Overview</CardTitle>
                <CardDescription>
                  Deterministic compatibility scores against active roles for {data?.profile?.targetRole || 'your profile'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {radarData.length === 0 ? (
                  <p className='py-12 text-center text-sm text-[#A5A5A5]'>
                    No active jobs found to map yet.
                  </p>
                ) : (
                  <SkillRadarMap
                    data={radarData}
                    targetLabel='Target Match (80%)'
                    actualLabel='Your Match %'
                    heightClass='h-72'
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Career Action Center</CardTitle>
                <CardDescription>Next steps to strengthen your candidacy</CardDescription>
              </CardHeader>
              <CardContent className='space-y-3'>
                <Link
                  href='/student/resume'
                  className='flex items-center justify-between border border-white/15 bg-[#101111] p-3 text-sm font-semibold text-[#F5F3EB] transition-colors hover:border-[#FFD500] hover:text-[#FFD500]'
                >
                  <span className='flex items-center gap-2.5'>
                    <FileSearch className='size-4 text-[#FFD500]' />
                    Upload & Analyze Resume
                  </span>
                  <ArrowRight className='size-4 text-[#A5A5A5]' />
                </Link>
                <Link
                  href='/student/skill-gap'
                  className='flex items-center justify-between border border-white/15 bg-[#101111] p-3 text-sm font-semibold text-[#F5F3EB] transition-colors hover:border-[#F52E9C] hover:text-[#F52E9C]'
                >
                  <span className='flex items-center gap-2.5'>
                    <Target className='size-4 text-[#F52E9C]' />
                    Run Skill-Gap Diagnostic
                  </span>
                  <ArrowRight className='size-4 text-[#A5A5A5]' />
                </Link>
                <Link
                  href='/student/jobs'
                  className='flex items-center justify-between border border-white/15 bg-[#101111] p-3 text-sm font-semibold text-[#F5F3EB] transition-colors hover:border-[#00C875] hover:text-[#00C875]'
                >
                  <span className='flex items-center gap-2.5'>
                    <Briefcase className='size-4 text-[#00C875]' />
                    Browse Matched Jobs
                  </span>
                  <ArrowRight className='size-4 text-[#A5A5A5]' />
                </Link>
                <Link
                  href='/student/saved-jobs'
                  className='flex items-center justify-between border border-white/15 bg-[#101111] p-3 text-sm font-semibold text-[#F5F3EB] transition-colors hover:border-[#003CFF] hover:text-[#9DB4FF]'
                >
                  <span className='flex items-center gap-2.5'>
                    <Bookmark className='size-4 text-[#003CFF]' />
                    View Saved Jobs
                  </span>
                  <ArrowRight className='size-4 text-[#A5A5A5]' />
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Top Recommended Jobs */}
          <Card>
            <CardHeader className='flex flex-row items-center justify-between'>
              <div>
                <CardTitle>Top Recommended Jobs</CardTitle>
                <CardDescription>Ranked by your skills, education, projects, and experience</CardDescription>
              </div>
              <Link href='/student/jobs' className='text-sm font-bold text-[#FFD500] hover:underline'>
                View all →
              </Link>
            </CardHeader>
            <CardContent>
              {topJobs.length === 0 ? (
                <p className='py-8 text-center text-sm text-[#A5A5A5]'>No active job openings available yet.</p>
              ) : (
                <div className='grid gap-4 md:grid-cols-2'>
                  {topJobs.map((job) => (
                    <div key={job.id} className='border border-white/15 bg-[#101111] p-4'>
                      <div className='flex items-start justify-between gap-3'>
                        <div>
                          <h4 className='font-bold text-[#F5F3EB]'>{job.title}</h4>
                          <p className='text-xs text-[#A5A5A5]'>
                            {job.company.name} · {job.location}
                          </p>
                        </div>
                        <Badge variant={job.matchScore >= 75 ? 'green' : job.matchScore >= 50 ? 'blue' : 'amber'}>
                          {job.matchScore}% Match
                        </Badge>
                      </div>
                      <div className='mt-3 flex flex-wrap gap-1.5'>
                        {job.matchedSkills.slice(0, 4).map((sk) => (
                          <Badge key={sk} variant='green'>
                            ✓ {sk}
                          </Badge>
                        ))}
                        {job.missingSkills.slice(0, 2).map((sk) => (
                          <Badge key={sk} variant='red'>
                            Missing: {sk}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
