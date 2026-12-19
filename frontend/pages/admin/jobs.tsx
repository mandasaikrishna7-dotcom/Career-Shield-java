'use client';

import { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, invalidateCache, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@frontend/components/ui/card';

interface AdminJob {
  id: string;
  title: string;
  location: string;
  status: 'ACTIVE' | 'PAUSED' | 'CLOSED' | 'REMOVED';
  company: { name: string };
  recruiter: { user: { fullName: string; email: string } };
  _count: { applications: number };
}

export default function AdminJobsPage() {
  const cached = getCached<AdminJob[]>('admin:jobs');
  const [jobs, setJobs] = useState<AdminJob[]>(cached ?? []);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    fetch('/api/admin/jobs')
      .then((r) => r.json())
      .then((d) => {
        const list = d.jobs ?? [];
        setCached('admin:jobs', list);
        setJobs(list);
      })
      .finally(() => setLoading(false));
  }, []);

  async function setStatus(jobId: string, status: AdminJob['status']) {
    const res = await fetch('/api/admin/jobs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, status }),
    });
    if (res.ok) {
      setJobs((prev) => {
        const next = prev.map((j) => (j.id === jobId ? { ...j, status } : j));
        setCached('admin:jobs', next);
        return next;
      });
      invalidateCache('admin:overview');
      invalidateCache('recruiter:');
      invalidateCache('student:');
    }
  }

  async function deleteJob(jobId: string) {
    if (!confirm('Remove this job posting permanently?')) return;
    const res = await fetch(`/api/admin/jobs?jobId=${jobId}`, { method: 'DELETE' });
    if (res.ok) {
      setJobs((prev) => {
        const next = prev.filter((j) => j.id !== jobId);
        setCached('admin:jobs', next);
        return next;
      });
      invalidateCache('admin:overview');
      invalidateCache('recruiter:');
      invalidateCache('student:');
    }
  }

  return (
    <DashboardShell
      role='ADMIN'
      title='Job Moderation & Management'
      subtitle='Audit posted roles and remove duplicate or inappropriate job listings.'
    >
      <Card>
        <CardHeader>
          <CardTitle>All Job Postings ({jobs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className='flex h-48 items-center justify-center'>
              <Loader2 className='size-6 animate-spin text-[#FFD500]' />
            </div>
          ) : (
            <div className='divide-y divide-white/15'>
              {jobs.map((job) => (
                <div key={job.id} className='flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center'>
                  <div>
                    <div className='flex flex-wrap items-center gap-2'>
                      <p className='font-bold text-[#F5F3EB]'>{job.title}</p>
                      <Badge variant={job.status === 'ACTIVE' ? 'green' : job.status === 'REMOVED' ? 'red' : 'amber'}>
                        {job.status}
                      </Badge>
                      <Badge variant='outline'>{job._count.applications} applicant(s)</Badge>
                    </div>
                    <p className='mt-0.5 text-xs text-[#A5A5A5]'>
                      {job.company.name} · {job.location} · Posted by {job.recruiter.user.fullName}
                    </p>
                  </div>

                  <div className='flex items-center gap-2'>
                    <select
                      value={job.status}
                      onChange={(e) => setStatus(job.id, e.target.value as AdminJob['status'])}
                      className='h-8 rounded-none border border-white/20 bg-[#101111] px-2.5 text-xs font-semibold text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
                    >
                      <option value='ACTIVE'>ACTIVE</option>
                      <option value='PAUSED'>PAUSED</option>
                      <option value='CLOSED'>CLOSED</option>
                      <option value='REMOVED'>REMOVED</option>
                    </select>
                    <Button size='sm' variant='outline' onClick={() => deleteJob(job.id)}>
                      <Trash2 className='size-3.5 text-[#F52E9C]' />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
