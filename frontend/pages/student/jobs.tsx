'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Briefcase, CheckCircle2, DollarSign, Loader2, MapPin, Search, Sparkles } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, invalidateCache, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent } from '@frontend/components/ui/card';
import { Input } from '@frontend/components/ui/input';

interface JobRecommendation {
  id: string;
  title: string;
  description: string;
  location: string;
  workMode: string;
  employmentType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  company: { name: string; industry: string };
  requiredSkills: Array<{ skillName: string; requirementType: string }>;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
  isSaved: boolean;
  applicationStatus: string | null;
}

export default function JobRecommendationsPage() {
  const cachedJobs = getCached<JobRecommendation[]>('student:jobs:ALL');
  const [jobs, setJobs] = useState<JobRecommendation[]>(cachedJobs ?? []);
  const [query, setQuery] = useState('');
  const [workMode, setWorkMode] = useState('ALL');
  const [loading, setLoading] = useState(!cachedJobs);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  async function loadJobs(q = query, mode = workMode, showSpinner = true) {
    if (showSpinner) setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (mode !== 'ALL') params.set('workMode', mode);
    const res = await fetch(`/api/student/jobs?${params.toString()}`);
    const data = await res.json();
    const list = data.jobs ?? [];
    if (!q.trim() && mode === 'ALL') {
      setCached('student:jobs:ALL', list);
    }
    setJobs(list);
    setLoading(false);
  }

  useEffect(() => {
    loadJobs('', 'ALL', !cachedJobs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggleSave(job: JobRecommendation) {
    setBusyJobId(job.id);
    if (job.isSaved) {
      await fetch(`/api/student/saved-jobs?jobId=${job.id}`, { method: 'DELETE' });
    } else {
      await fetch('/api/student/saved-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: job.id }),
      });
    }
    setJobs((prev) => {
      const next = prev.map((j) => (j.id === job.id ? { ...j, isSaved: !j.isSaved } : j));
      if (!query.trim() && workMode === 'ALL') setCached('student:jobs:ALL', next);
      return next;
    });
    invalidateCache('student:saved');
    invalidateCache('student:dashboard');
    setBusyJobId(null);
  }

  async function applyToJob(job: JobRecommendation) {
    setBusyJobId(job.id);
    setFeedback('');
    const res = await fetch('/api/student/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: job.id,
        coverNote: `Applying for ${job.title} with a ${job.matchScore}% Career Shield match score.`,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setJobs((prev) => {
        const next = prev.map((j) => (j.id === job.id ? { ...j, applicationStatus: 'APPLIED' } : j));
        if (!query.trim() && workMode === 'ALL') setCached('student:jobs:ALL', next);
        return next;
      });
      invalidateCache('student:applications');
      invalidateCache('student:saved');
      invalidateCache('student:dashboard');
      setFeedback(`Application submitted to ${job.company.name} for ${job.title}!`);
    } else {
      setFeedback(data.error || 'Could not apply to job.');
    }
    setBusyJobId(null);
  }

  return (
    <DashboardShell
      role='STUDENT'
      title='AI Job Recommendations'
      subtitle='Explainable job matches ranked deterministically against your profile and resume.'
    >
      <div className='space-y-6'>
        <Card>
          <CardContent className='pt-5'>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadJobs(query, workMode);
              }}
              className='flex flex-col gap-3 sm:flex-row'
            >
              <div className='relative flex-1'>
                <Search className='absolute left-3.5 top-3 size-4 text-[#A5A5A5]' />
                <Input
                  placeholder='Search by role, company, location, or skill (e.g. React, Python)...'
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className='pl-10'
                />
              </div>
              <select
                value={workMode}
                onChange={(e) => {
                  setWorkMode(e.target.value);
                  loadJobs(query, e.target.value);
                }}
                className='h-10 rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
              >
                <option value='ALL'>All Work Modes</option>
                <option value='Remote'>Remote</option>
                <option value='Hybrid'>Hybrid</option>
                <option value='On-site'>On-site</option>
              </select>
              <Button type='submit'>Filter Matches</Button>
            </form>
          </CardContent>
        </Card>

        {feedback && (
          <div className='border border-[#003CFF] bg-[#003CFF]/15 px-4 py-3 text-sm text-[#F5F3EB]'>
            {feedback}
          </div>
        )}

        {loading ? (
          <div className='flex h-64 items-center justify-center'>
            <Loader2 className='size-7 animate-spin text-[#FFD500]' />
          </div>
        ) : jobs.length === 0 ? (
          <Card>
            <CardContent className='py-12 text-center text-sm text-[#A5A5A5]'>
              No matching active jobs found for your filter.
            </CardContent>
          </Card>
        ) : (
          <div className='space-y-4'>
            {jobs.map((job) => (
              <Card key={job.id} className='transition-colors hover:border-[#FFD500]'>
                <CardContent className='pt-6'>
                  <div className='flex flex-col justify-between gap-4 lg:flex-row lg:items-start'>
                    <div className='space-y-2'>
                      <div className='flex flex-wrap items-center gap-2.5'>
                        <h3 className='text-lg font-bold text-[#F5F3EB]'>{job.title}</h3>
                        <Badge variant={job.matchScore >= 75 ? 'green' : job.matchScore >= 50 ? 'blue' : 'amber'}>
                          <Sparkles className='size-3' /> {job.matchScore}% Match
                        </Badge>
                        <Badge variant='outline'>{job.workMode}</Badge>
                        <Badge variant='outline'>{job.employmentType}</Badge>
                      </div>

                      <div className='flex flex-wrap items-center gap-4 text-xs text-[#A5A5A5]'>
                        <span className='flex items-center gap-1 font-semibold text-[#F5F3EB]'>
                          <Briefcase className='size-3.5 text-[#FFD500]' /> {job.company.name}
                        </span>
                        <span className='flex items-center gap-1'>
                          <MapPin className='size-3.5' /> {job.location}
                        </span>
                        {job.salaryMin && job.salaryMax && (
                          <span className='flex items-center gap-1 text-[#00C875]'>
                            <DollarSign className='size-3.5' /> ${job.salaryMin.toLocaleString()} – $
                            {job.salaryMax.toLocaleString()}
                          </span>
                        )}
                      </div>

                      <p className='max-w-3xl text-sm text-[#A5A5A5]'>{job.description}</p>

                      <p className='border-l-2 border-l-[#003CFF] bg-[#101111] px-3 py-2 text-xs text-[#F5F3EB]'>
                        <span className='font-bold text-[#FFD500]'>Why this matches: </span>
                        {job.explanation}
                      </p>

                      <div className='flex flex-wrap gap-1.5 pt-1'>
                        {job.matchedSkills.map((sk) => (
                          <Badge key={`m-${sk}`} variant='green'>
                            ✓ {sk}
                          </Badge>
                        ))}
                        {job.missingSkills.map((sk) => (
                          <Badge key={`g-${sk}`} variant='red'>
                            Missing: {sk}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className='flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-end'>
                      {job.applicationStatus ? (
                        <Badge variant='purple' className='px-3 py-1.5 text-xs'>
                          <CheckCircle2 className='size-3.5' /> {job.applicationStatus.replace(/_/g, ' ')}
                        </Badge>
                      ) : (
                        <Button
                          onClick={() => applyToJob(job)}
                          disabled={busyJobId === job.id}
                        >
                          {busyJobId === job.id ? <Loader2 className='size-4 animate-spin' /> : 'Apply Now'}
                        </Button>
                      )}

                      <div className='flex items-center gap-2'>
                        <Button
                          variant='outline'
                          size='sm'
                          onClick={() => toggleSave(job)}
                          disabled={busyJobId === job.id}
                        >
                          <Bookmark className={`size-3.5 ${job.isSaved ? 'fill-[#FFD500] text-[#FFD500]' : ''}`} />
                          {job.isSaved ? 'Saved' : 'Save'}
                        </Button>
                        <Link
                          href={`/student/skill-gap?jobId=${job.id}`}
                          className='inline-flex h-8 items-center border border-white/25 bg-[#101111] px-3 text-xs font-semibold text-[#F5F3EB] hover:border-[#F52E9C] hover:text-[#F52E9C]'
                        >
                          Analyze Skill Gap
                        </Link>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
