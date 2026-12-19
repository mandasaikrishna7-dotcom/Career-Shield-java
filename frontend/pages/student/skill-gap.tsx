'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, CheckCircle2, Loader2, Target, XCircle } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { SkillRadarMap } from '@frontend/components/ui/skill-radar-map';

interface SkillGapData {
  targetTitle: string;
  availableSkills: string[];
  missingSkills: string[];
  completionPercentage: number;
  roadmap: Array<{
    skillName: string;
    priority: string;
    difficulty: string;
    importance: string;
    topics: string[];
    url: string;
    estimatedHours: number;
    sequenceOrder: number;
  }>;
  availableTracks: string[];
  availableJobs: Array<{ id: string; label: string }>;
}

export default function SkillGapPage() {
  const searchParams = useSearchParams();
  const jobIdParam = searchParams.get('jobId');
  const defaultTrack = 'Full Stack Developer';
  const initialMode: 'track' | 'job' = jobIdParam ? 'job' : 'track';
  const initialValue = jobIdParam ?? defaultTrack;
  const initialCached = getCached<SkillGapData>(`student:skill-gap:${initialMode}:${initialValue}`);

  const [data, setData] = useState<SkillGapData | null>(initialCached ?? null);
  const [selectedMode, setSelectedMode] = useState<'track' | 'job'>(initialMode);
  const [selectedValue, setSelectedValue] = useState(initialValue);
  const [loading, setLoading] = useState(!initialCached);

  async function loadGap(mode: 'track' | 'job', value: string, showSpinner = true) {
    const cacheKey = `student:skill-gap:${mode}:${value}`;
    const cached = getCached<SkillGapData>(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else if (showSpinner) {
      setLoading(true);
    }
    const param = mode === 'job' ? `jobId=${encodeURIComponent(value)}` : `track=${encodeURIComponent(value)}`;
    const res = await fetch(`/api/student/skill-gap?${param}`);
    const json = await res.json();
    if (res.ok && Array.isArray(json.availableSkills)) {
      setCached(cacheKey, json);
      setData(json);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (jobIdParam) {
      setSelectedMode('job');
      setSelectedValue(jobIdParam);
      loadGap('job', jobIdParam);
    } else {
      loadGap('track', defaultTrack, !initialCached);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobIdParam]);

  const radarData = data
    ? [
        ...data.availableSkills.map((s) => ({ subject: s, target: 80, actual: 95 })),
        ...data.missingSkills.map((s) => ({ subject: s, target: 80, actual: 22 })),
      ].slice(0, 10)
    : [];

  return (
    <DashboardShell
      role='STUDENT'
      title='Skill Gap Analysis'
      subtitle='Compare your current skills against target career tracks or live job postings.'
    >
      <div className='space-y-6'>
        {/* Target Selector */}
        <Card>
          <CardContent className='pt-5'>
            <div className='grid gap-4 md:grid-cols-2'>
              <div>
                <label className='mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>
                  Select Career Track
                </label>
                <select
                  value={selectedMode === 'track' ? selectedValue : ''}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setSelectedMode('track');
                    setSelectedValue(e.target.value);
                    loadGap('track', e.target.value);
                  }}
                  className='h-10 w-full rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
                >
                  <option value=''>-- Choose a career track --</option>
                  {(data?.availableTracks ?? ['Full Stack Developer', 'AI / Machine Learning Engineer', 'Cloud & DevOps Engineer']).map(
                    (t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className='mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>
                  Or Compare Against a Specific Job Posting
                </label>
                <select
                  value={selectedMode === 'job' ? selectedValue : ''}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setSelectedMode('job');
                    setSelectedValue(e.target.value);
                    loadGap('job', e.target.value);
                  }}
                  className='h-10 w-full rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
                >
                  <option value=''>-- Choose a live job opening --</option>
                  {(data?.availableJobs ?? []).map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {loading || !data ? (
          <div className='flex h-64 items-center justify-center'>
            <Loader2 className='size-7 animate-spin text-[#FFD500]' />
          </div>
        ) : (
          <div className='grid gap-6 lg:grid-cols-3'>
            {/* Completion & Chart */}
            <Card className='border-t-2 border-t-[#FFD500]'>
              <CardHeader>
                <CardTitle className='flex items-center gap-2'>
                  <Target className='size-4 text-[#FFD500]' /> {data.targetTitle}
                </CardTitle>
                <CardDescription>Overall skill readiness percentage</CardDescription>
              </CardHeader>
              <CardContent>
                <div className='flex items-baseline justify-between'>
                  <span className='text-4xl font-bold text-[#F5F3EB]'>{data.completionPercentage}%</span>
                  <Badge variant={data.completionPercentage >= 75 ? 'green' : 'amber'}>
                    {data.availableSkills.length} / {data.availableSkills.length + data.missingSkills.length} skills
                  </Badge>
                </div>
                <div className='mt-3 h-2.5 w-full overflow-hidden bg-white/10'>
                  <div
                    className='h-full bg-[#00C875]'
                    style={{ width: `${data.completionPercentage}%` }}
                  />
                </div>

                <div className='mt-4'>
                  <SkillRadarMap
                    data={radarData}
                    targetLabel='Role Requirement'
                    actualLabel='Your Skill Level'
                    heightClass='h-64'
                  />
                </div>
              </CardContent>
            </Card>

            {/* Available vs Missing Skills */}
            <div className='space-y-6 lg:col-span-2'>
              <div className='grid gap-6 md:grid-cols-2'>
                <Card className='border-t-2 border-t-[#00C875]'>
                  <CardHeader>
                    <CardTitle className='flex items-center gap-2 text-[#00C875]'>
                      <CheckCircle2 className='size-4' /> Existing Skills ({data.availableSkills.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className='flex flex-wrap gap-2'>
                    {data.availableSkills.length === 0 ? (
                      <p className='text-xs text-[#A5A5A5]'>No matching skills recorded yet.</p>
                    ) : (
                      data.availableSkills.map((s) => (
                        <Badge key={s} variant='green'>
                          ✓ {s}
                        </Badge>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card className='border-t-2 border-t-[#F52E9C]'>
                  <CardHeader>
                    <CardTitle className='flex items-center gap-2 text-[#F52E9C]'>
                      <XCircle className='size-4' /> Missing Skills ({data.missingSkills.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className='flex flex-wrap gap-2'>
                    {data.missingSkills.length === 0 ? (
                      <p className='text-xs text-[#00C875]'>Zero gaps! You meet every listed skill requirement.</p>
                    ) : (
                      data.missingSkills.map((s) => (
                        <Badge key={s} variant='red'>
                          {s}
                        </Badge>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className='flex flex-row items-center justify-between'>
                  <div>
                    <CardTitle>Priority Gap Breakdown & Recommended Resources</CardTitle>
                    <CardDescription>Ordered by importance and learning difficulty</CardDescription>
                  </div>
                  <Link
                    href='/student/roadmap'
                    className='inline-flex items-center gap-1 text-xs font-bold text-[#FFD500] hover:underline'
                  >
                    Full Roadmap <ArrowRight className='size-3.5' />
                  </Link>
                </CardHeader>
                <CardContent className='space-y-3'>
                  {data.roadmap.length === 0 ? (
                    <p className='text-sm text-[#00C875]'>All target skills satisfied.</p>
                  ) : (
                    data.roadmap.map((step) => (
                      <div
                        key={step.skillName}
                        className='flex flex-col justify-between gap-3 border border-white/15 bg-[#101111] p-3.5 sm:flex-row sm:items-center'
                      >
                        <div>
                          <div className='flex items-center gap-2'>
                            <span className='font-bold text-[#F5F3EB]'>{step.skillName}</span>
                            <Badge variant={step.priority === 'HIGH' ? 'red' : 'amber'}>
                              {step.priority} Priority
                            </Badge>
                            <Badge variant='blue'>{step.difficulty}</Badge>
                          </div>
                          <p className='mt-1 text-xs text-[#A5A5A5]'>
                            Topics: {step.topics.join(' · ')} ({step.estimatedHours}h est.)
                          </p>
                        </div>
                        <a
                          href={step.url}
                          target='_blank'
                          rel='noreferrer'
                          className='shrink-0 border border-[#FFD500] bg-[#FFD500] px-3 py-1.5 text-xs font-bold text-[#101111] hover:bg-[#ffe14d]'
                        >
                          Open Resource ↗
                        </a>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
