'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, Edit3, Loader2, MapPin, PlusCircle, Trash2, Users } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, invalidateCache, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';

interface RecruiterJob {
  id: string;
  title: string;
  location: string;
  workMode: string;
  employmentType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  status: string;
  company: { name: string };
  skills: Array<{ skillName: string; requirementType: string }>;
  _count: { applications: number };
}

export default function RecruiterDashboardPage() {
  const cachedJobs = getCached<RecruiterJob[]>('recruiter:jobs');
  const cachedCompany = getCached<string>('recruiter:companyName');
  const [jobs, setJobs] = useState<RecruiterJob[]>(cachedJobs ?? []);
  const [companyName, setCompanyName] = useState(cachedCompany ?? '');
  const [loading, setLoading] = useState(!cachedJobs);

  useEffect(() => {
    Promise.all([
      fetch('/api/recruiter/jobs').then((r) => r.json()),
      fetch('/api/recruiter/profile').then((r) => r.json()),
    ])
      .then(([jobsRes, profRes]) => {
        const list = jobsRes.jobs ?? [];
        const name = profRes.profile?.company?.name ?? 'Your Company';
        setCached('recruiter:jobs', list);
        setCached('recruiter:companyName', name);
        setJobs(list);
        setCompanyName(name);
      })
      .finally(() => setLoading(false));
  }, []);

  async function deleteJob(id: string) {
    if (!confirm('Delete this job posting permanently?')) return;
    const res = await fetch(`/api/recruiter/jobs/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setJobs((prev) => {
        const next = prev.filter((j) => j.id !== id);
        setCached('recruiter:jobs', next);
        return next;
      });
      invalidateCache('recruiter:applicants');
      invalidateCache('admin:');
      invalidateCache('student:');
    }
  }

  const totalApplicants = jobs.reduce((acc, j) => acc + (j._count?.applications ?? 0), 0);
  const activeCount = jobs.filter((j) => j.status === 'ACTIVE').length;

  return (
    <DashboardShell
      role='RECRUITER'
      title='Recruiter Dashboard'
      subtitle={`Manage job openings and matched candidates for ${companyName || 'your organization'}.`}
    >
      {loading ? (
        <div className='flex h-64 items-center justify-center'>
          <Loader2 className='size-7 animate-spin text-[#FFD500]' />
        </div>
      ) : (
        <div className='space-y-6'>
          <div className='grid gap-4 sm:grid-cols-3'>
            <Card className='border-t-2 border-t-[#FFD500]'>
              <CardContent className='pt-5'>
                <p className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Total Job Postings</p>
                <p className='mt-2 text-3xl font-bold text-[#F5F3EB]'>{jobs.length}</p>
              </CardContent>
            </Card>
            <Card className='border-t-2 border-t-[#00C875]'>
              <CardContent className='pt-5'>
                <p className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Active Openings</p>
                <p className='mt-2 text-3xl font-bold text-[#00C875]'>{activeCount}</p>
              </CardContent>
            </Card>
            <Card className='border-t-2 border-t-[#F52E9C]'>
              <CardContent className='pt-5'>
                <p className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Total Applicants</p>
                <p className='mt-2 text-3xl font-bold text-[#F52E9C]'>{totalApplicants}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between'>
              <div>
                <CardTitle>Your Job Postings</CardTitle>
                <CardDescription>Create, edit, or delete openings and review ranked applicants</CardDescription>
              </div>
              <Link
                href='/recruiter/jobs/new'
                className='inline-flex items-center gap-2 bg-[#FFD500] px-4 py-2 text-xs font-bold text-[#101111] transition-colors hover:bg-[#ffe14d]'
              >
                <PlusCircle className='size-4' /> Post New Job
              </Link>
            </CardHeader>
            <CardContent>
              {jobs.length === 0 ? (
                <div className='py-12 text-center text-sm text-[#A5A5A5]'>
                  No job postings yet. Create your first job opening!
                </div>
              ) : (
                <div className='space-y-4'>
                  {jobs.map((job) => (
                    <div
                      key={job.id}
                      className='flex flex-col justify-between gap-4 border border-white/15 bg-[#101111] p-4 transition-colors hover:border-[#FFD500] lg:flex-row lg:items-center'
                    >
                      <div className='space-y-1.5'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <h3 className='font-bold text-[#F5F3EB]'>{job.title}</h3>
                          <Badge variant={job.status === 'ACTIVE' ? 'green' : 'amber'}>{job.status}</Badge>
                          <Badge variant='blue'>
                            <Users className='size-3' /> {job._count.applications} applicant(s)
                          </Badge>
                        </div>
                        <p className='flex flex-wrap items-center gap-3 text-xs text-[#A5A5A5]'>
                          <span className='flex items-center gap-1 text-[#F5F3EB]'>
                            <Briefcase className='size-3.5 text-[#FFD500]' /> {job.company.name}
                          </span>
                          <span className='flex items-center gap-1'>
                            <MapPin className='size-3.5' /> {job.location} ({job.workMode})
                          </span>
                          {job.salaryMin && job.salaryMax && (
                            <span className='text-[#00C875]'>
                              ${job.salaryMin.toLocaleString()} – ${job.salaryMax.toLocaleString()}
                            </span>
                          )}
                        </p>
                        <div className='flex flex-wrap gap-1.5 pt-1'>
                          {job.skills.map((s) => (
                            <Badge key={s.skillName} variant={s.requirementType === 'REQUIRED' ? 'purple' : 'outline'}>
                              {s.skillName} {s.requirementType === 'OPTIONAL' ? '(opt)' : ''}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div className='flex flex-wrap items-center gap-2'>
                        <Link
                          href={`/recruiter/applicants?jobId=${job.id}`}
                          className='inline-flex h-8 items-center bg-[#003CFF] px-3 text-xs font-bold text-white transition-colors hover:bg-[#1a52ff]'
                        >
                          View Applicants
                        </Link>
                        <Link
                          href={`/recruiter/jobs/${job.id}/edit`}
                          className='inline-flex h-8 items-center gap-1 border border-white/25 bg-[#161718] px-3 text-xs font-semibold text-[#F5F3EB] hover:border-[#FFD500] hover:text-[#FFD500]'
                        >
                          <Edit3 className='size-3.5' /> Edit
                        </Link>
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
        </div>
      )}
    </DashboardShell>
  );
}
