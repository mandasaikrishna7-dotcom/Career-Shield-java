'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, ClipboardCheck, Loader2 } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Card, CardContent } from '@frontend/components/ui/card';

interface ApplicationItem {
  id: string;
  status: 'APPLIED' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'INTERVIEW_SCHEDULED' | 'SELECTED' | 'REJECTED';
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  recruiterNotes?: string | null;
  appliedAt: string;
  job: {
    id: string;
    title: string;
    location: string;
    company: { name: string };
  };
}

const STATUS_BADGE: Record<ApplicationItem['status'], 'blue' | 'amber' | 'purple' | 'green' | 'red'> = {
  APPLIED: 'blue',
  UNDER_REVIEW: 'amber',
  SHORTLISTED: 'purple',
  INTERVIEW_SCHEDULED: 'purple',
  SELECTED: 'green',
  REJECTED: 'red',
};

export default function StudentApplicationsPage() {
  const cached = getCached<ApplicationItem[]>('student:applications');
  const [applications, setApplications] = useState<ApplicationItem[]>(cached ?? []);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    fetch('/api/student/applications')
      .then((r) => r.json())
      .then((d) => {
        const list = d.applications ?? [];
        setCached('student:applications', list);
        setApplications(list);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell
      role='STUDENT'
      title='Application Tracking'
      subtitle='Real-time hiring status updates from recruiters across all submitted applications.'
    >
      {loading ? (
        <div className='flex h-64 items-center justify-center'>
          <Loader2 className='size-7 animate-spin text-[#FFD500]' />
        </div>
      ) : applications.length === 0 ? (
        <Card>
          <CardContent className='py-12 text-center'>
            <ClipboardCheck className='mx-auto size-10 text-[#A5A5A5]' />
            <p className='mt-3 text-sm font-bold text-[#F5F3EB]'>No applications submitted yet</p>
            <p className='mt-1 text-xs text-[#A5A5A5]'>Find matched openings and submit your first application.</p>
            <Link
              href='/student/jobs'
              className='mt-4 inline-flex bg-[#FFD500] px-4 py-2 text-xs font-bold text-[#101111] hover:bg-[#ffe14d]'
            >
              Browse Job Recommendations
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className='space-y-4'>
          {applications.map((app) => (
            <Card key={app.id}>
              <CardContent className='pt-6'>
                <div className='flex flex-col justify-between gap-4 sm:flex-row sm:items-center'>
                  <div className='space-y-1.5'>
                    <div className='flex flex-wrap items-center gap-2.5'>
                      <h3 className='text-base font-bold text-[#F5F3EB]'>{app.job.title}</h3>
                      <Badge variant={STATUS_BADGE[app.status]}>{app.status.replace(/_/g, ' ')}</Badge>
                      <Badge variant='outline'>{app.matchScore}% Match</Badge>
                    </div>
                    <p className='text-xs text-[#A5A5A5]'>
                      {app.job.company.name} · {app.job.location}
                    </p>
                    {app.recruiterNotes && (
                      <p className='mt-2 border-l-2 border-l-[#003CFF] bg-[#101111] px-3 py-2 text-xs text-[#F5F3EB]'>
                        <span className='font-bold text-[#FFD500]'>Recruiter Note:</span> {app.recruiterNotes}
                      </p>
                    )}
                  </div>
                  <div className='flex items-center gap-1.5 text-xs text-[#A5A5A5]'>
                    <Calendar className='size-3.5 text-[#FFD500]' />
                    Applied {new Date(app.appliedAt).toLocaleDateString()}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
