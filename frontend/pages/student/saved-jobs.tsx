'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, CheckCircle2, Loader2, MapPin, Trash2 } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, invalidateCache, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent } from '@frontend/components/ui/card';

interface SavedJobItem {
  id: string;
  savedAt: string;
  job: {
    id: string;
    title: string;
    location: string;
    workMode: string;
    status: string;
    salaryMin: number | null;
    salaryMax: number | null;
    company: { name: string };
    matchScore: number;
    matchedSkills: string[];
    missingSkills: string[];
    applicationStatus: string | null;
  };
}

export default function SavedJobsPage() {
  const cached = getCached<SavedJobItem[]>('student:saved-jobs');
  const [savedJobs, setSavedJobs] = useState<SavedJobItem[]>(cached ?? []);
  const [loading, setLoading] = useState(!cached);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetch('/api/student/saved-jobs')
      .then((r) => r.json())
      .then((d) => {
        const list = d.savedJobs ?? [];
        setCached('student:saved-jobs', list);
        setSavedJobs(list);
      })
      .finally(() => setLoading(false));
  }, []);

  async function removeSaved(jobId: string) {
    setBusyId(jobId);
    await fetch(`/api/student/saved-jobs?jobId=${jobId}`, { method: 'DELETE' });
    setSavedJobs((prev) => {
      const next = prev.filter((item) => item.job.id !== jobId);
      setCached('student:saved-jobs', next);
      return next;
    });
    invalidateCache('student:jobs');
    invalidateCache('student:dashboard');
    setBusyId(null);
  }

  async function applyJob(jobId: string) {
    setBusyId(jobId);
    setFeedback('');
    const res = await fetch('/api/student/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setSavedJobs((prev) => {
        const next = prev.map((item) =>
          item.job.id === jobId ? { ...item, job: { ...item.job, applicationStatus: 'APPLIED' } } : item
        );
        setCached('student:saved-jobs', next);
        return next;
      });
      invalidateCache('student:applications');
      invalidateCache('student:jobs');
      invalidateCache('student:dashboard');
      setFeedback('Application submitted successfully!');
    } else {
      setFeedback(data.error || 'Could not submit application for this job.');
    }
    setBusyId(null);
  }

  return (
    <DashboardShell
      role='STUDENT'
      title='Saved Jobs'
      subtitle='Bookmarks you are preparing for or planning to apply to.'
    >
      {feedback && (
        <div className='mb-4 border border-[#003CFF] bg-[#003CFF]/15 px-4 py-2.5 text-sm text-[#F5F3EB]'>
          {feedback}
        </div>
      )}
      {loading ? (
        <div className='flex h-64 items-center justify-center'>
          <Loader2 className='size-7 animate-spin text-[#FFD500]' />
        </div>
      ) : savedJobs.length === 0 ? (
        <Card>
          <CardContent className='py-12 text-center'>
            <Bookmark className='mx-auto size-10 text-[#A5A5A5]' />
            <p className='mt-3 text-sm font-bold text-[#F5F3EB]'>No saved jobs yet</p>
            <p className='mt-1 text-xs text-[#A5A5A5]'>Browse AI Job Recommendations and bookmark roles you like.</p>
            <Link
              href='/student/jobs'
              className='mt-4 inline-flex bg-[#FFD500] px-4 py-2 text-xs font-bold text-[#101111] hover:bg-[#ffe14d]'
            >
              Explore Jobs
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className='space-y-4'>
          {savedJobs.map(({ id, job }) => (
            <Card key={id}>
              <CardContent className='flex flex-col justify-between gap-4 pt-6 sm:flex-row sm:items-center'>
                <div className='space-y-1.5'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <h3 className='text-base font-bold text-[#F5F3EB]'>{job.title}</h3>
                    <Badge variant='blue'>{job.matchScore}% Match</Badge>
                    <Badge variant='outline'>{job.workMode}</Badge>
                  </div>
                  <p className='flex items-center gap-2 text-xs text-[#A5A5A5]'>
                    <span className='font-semibold text-[#F5F3EB]'>{job.company.name}</span>
                    <span>•</span>
                    <span className='flex items-center gap-1'>
                      <MapPin className='size-3.5' /> {job.location}
                    </span>
                  </p>
                  <div className='flex flex-wrap gap-1.5 pt-1'>
                    {job.missingSkills.slice(0, 4).map((m) => (
                      <Badge key={m} variant='red'>
                        Gap: {m}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className='flex items-center gap-2'>
                  {job.applicationStatus ? (
                    <Badge variant='green'>
                      <CheckCircle2 className='size-3.5' /> {job.applicationStatus.replace(/_/g, ' ')}
                    </Badge>
                  ) : job.status !== 'ACTIVE' ? (
                    <Badge variant='amber'>{job.status}</Badge>
                  ) : (
                    <Button size='sm' onClick={() => applyJob(job.id)} disabled={busyId === job.id}>
                      Apply
                    </Button>
                  )}
                  <Button
                    size='sm'
                    variant='outline'
                    onClick={() => removeSaved(job.id)}
                    disabled={busyId === job.id}
                  >
                    <Trash2 className='size-3.5 text-red-600' />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
