'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FileText, Loader2, Sparkles, Users } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, invalidateCache, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Card, CardContent } from '@frontend/components/ui/card';

interface Applicant {
  id: string;
  status: 'APPLIED' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'INTERVIEW_SCHEDULED' | 'SELECTED' | 'REJECTED';
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  matchExplanation?: string;
  coverNote?: string;
  appliedAt: string;
  job: { id: string; title: string };
  student: {
    university?: string;
    degree?: string;
    graduationYear?: number;
    technicalSkills: string[];
    softSkills: string[];
    user: { fullName: string; email: string };
    resumes: Array<{ fileName: string; qualityScore: number }>;
  };
}

const STATUSES: Applicant['status'][] = [
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'SELECTED',
  'REJECTED',
];

export default function ManageApplicantsPage() {
  const searchParams = useSearchParams();
  const jobId = searchParams.get('jobId');
  const cacheKey = jobId ? `recruiter:applicants:${jobId}` : 'recruiter:applicants:all';
  const initialCached = getCached<Applicant[]>(cacheKey);

  const [applicants, setApplicants] = useState<Applicant[]>(initialCached ?? []);
  const [loading, setLoading] = useState(!initialCached);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const cached = getCached<Applicant[]>(cacheKey);
    if (cached) {
      setApplicants(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    const url = jobId ? `/api/recruiter/applicants?jobId=${encodeURIComponent(jobId)}` : '/api/recruiter/applicants';

    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        const list = data.applicants ?? [];
        setCached(cacheKey, list);
        setApplicants(list);
      })
      .finally(() => setLoading(false));
  }, [cacheKey, jobId]);

  async function updateStatus(applicationId: string, status: Applicant['status']) {
    setUpdatingId(applicationId);
    const res = await fetch(`/api/recruiter/applicants/${applicationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setApplicants((prev) => {
        const next = prev.map((a) => (a.id === applicationId ? { ...a, status } : a));
        setCached(cacheKey, next);
        return next;
      });
      if (jobId) invalidateCache('recruiter:applicants:all');
      invalidateCache('admin:');
      invalidateCache('student:applications');
    }
    setUpdatingId(null);
  }

  return (
    <DashboardShell
      role='RECRUITER'
      title='Manage Applicants'
      subtitle='Review candidate resumes, skills, AI match percentages, and update hiring statuses.'
    >
      {jobId && (
        <div className='mb-4 flex items-center justify-between border border-[#003CFF] bg-[#003CFF]/15 px-4 py-2.5 text-xs text-[#F5F3EB]'>
          <span>
            Showing applicants for the selected job opening ({applicants.length} found).
          </span>
          <Link href='/recruiter/applicants' className='font-bold text-[#FFD500] hover:underline'>
            Show all applicants
          </Link>
        </div>
      )}

      {loading ? (
        <div className='flex h-64 items-center justify-center'>
          <Loader2 className='size-7 animate-spin text-[#FFD500]' />
        </div>
      ) : applicants.length === 0 ? (
        <Card>
          <CardContent className='py-12 text-center'>
            <Users className='mx-auto size-10 text-[#A5A5A5]' />
            <p className='mt-3 text-sm font-bold text-[#F5F3EB]'>No applicants yet</p>
            <p className='mt-1 text-xs text-[#A5A5A5]'>Students who apply to your active openings will appear here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className='space-y-4'>
          {applicants.map((app) => {
            const latestResume = app.student.resumes?.[0];
            return (
              <Card key={app.id}>
                <CardContent className='pt-6'>
                  <div className='flex flex-col justify-between gap-4 lg:flex-row lg:items-start'>
                    <div className='space-y-2'>
                      <div className='flex flex-wrap items-center gap-2.5'>
                        <h3 className='text-base font-bold text-[#F5F3EB]'>{app.student.user.fullName}</h3>
                        <Badge variant={app.matchScore >= 75 ? 'green' : 'blue'}>
                          <Sparkles className='size-3' /> {app.matchScore}% Match
                        </Badge>
                        <Badge variant='purple'>{app.job.title}</Badge>
                      </div>

                      <p className='text-xs text-[#A5A5A5]'>
                        {app.student.user.email} · {app.student.degree || 'Degree N/A'} at{' '}
                        {app.student.university || 'University N/A'} (Class of {app.student.graduationYear || '—'})
                      </p>

                      {latestResume && (
                        <p className='flex items-center gap-1.5 text-xs font-semibold text-[#F5F3EB]'>
                          <FileText className='size-3.5 text-[#FFD500]' />
                          Resume: {latestResume.fileName} (Quality Score: {latestResume.qualityScore}/100)
                        </p>
                      )}

                      {app.matchExplanation && (
                        <p className='border-l-2 border-l-[#003CFF] bg-[#101111] px-3 py-2 text-xs text-[#F5F3EB]'>
                          {app.matchExplanation}
                        </p>
                      )}

                      {app.coverNote && (
                        <p className='text-xs italic text-[#A5A5A5]'>&ldquo;{app.coverNote}&rdquo;</p>
                      )}

                      <div className='flex flex-wrap gap-1.5 pt-1'>
                        {app.matchedSkills.map((sk) => (
                          <Badge key={sk} variant='green'>
                            ✓ {sk}
                          </Badge>
                        ))}
                        {app.missingSkills.map((sk) => (
                          <Badge key={sk} variant='red'>
                            Missing: {sk}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className='flex shrink-0 flex-col gap-2 sm:items-end'>
                      <label className='text-[11px] font-bold uppercase tracking-wider text-[#A5A5A5]'>
                        Application Status
                      </label>
                      <select
                        value={app.status}
                        disabled={updatingId === app.id}
                        onChange={(e) => updateStatus(app.id, e.target.value as Applicant['status'])}
                        className='h-10 rounded-none border border-white/20 bg-[#101111] px-3 text-sm font-semibold text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                      <span className='text-[11px] text-[#A5A5A5]'>
                        Applied {new Date(app.appliedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
