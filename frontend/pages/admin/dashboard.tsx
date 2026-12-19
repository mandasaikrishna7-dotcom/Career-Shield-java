'use client';

import { useEffect, useState } from 'react';
import { Briefcase, Building2, FileSearch, Loader2, Users } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { SkillRadarMap } from '@frontend/components/ui/skill-radar-map';

interface AdminOverview {
  metrics: {
    totalStudents: number;
    totalRecruiters: number;
    totalCompanies: number;
    totalJobs: number;
    activeJobs: number;
    totalApplications: number;
    totalResumes: number;
  };
  applicationsByStatus: Array<{ status: string; count: number }>;
  topDemandedSkills: Array<{ skill: string; demandCount: number }>;
  companies: Array<{
    id: string;
    name: string;
    industry: string;
    location: string;
    _count: { jobs: number; recruiters: number };
  }>;
  recentApplications: Array<{
    id: string;
    status: string;
    matchScore: number;
    appliedAt: string;
    job: { title: string; company: { name: string } };
    student: { user: { fullName: string } };
  }>;
}

export default function AdminDashboardPage() {
  const cached = getCached<AdminOverview>('admin:overview');
  const [data, setData] = useState<AdminOverview | null>(cached ?? null);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    fetch('/api/admin/overview')
      .then((r) => r.json())
      .then((json) => {
        setCached('admin:overview', json);
        setData(json);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell
      role='ADMIN'
      title='Admin Analytics & Governance'
      subtitle='Platform-wide telemetry across students, recruiters, companies, and hiring pipelines.'
    >
      {loading || !data ? (
        <div className='flex h-64 items-center justify-center'>
          <Loader2 className='size-7 animate-spin text-[#FFD500]' />
        </div>
      ) : (
        <div className='space-y-6'>
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <Card className='border-t-2 border-t-[#FFD500]'>
              <CardContent className='pt-5'>
                <div className='flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>
                  <span>Total Students</span>
                  <Users className='size-4 text-[#FFD500]' />
                </div>
                <p className='mt-2 text-3xl font-bold text-[#F5F3EB]'>{data.metrics.totalStudents}</p>
                <p className='mt-1 text-xs text-[#A5A5A5]'>{data.metrics.totalResumes} resumes analyzed</p>
              </CardContent>
            </Card>
            <Card className='border-t-2 border-t-[#F52E9C]'>
              <CardContent className='pt-5'>
                <div className='flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>
                  <span>Recruiters & Companies</span>
                  <Building2 className='size-4 text-[#F52E9C]' />
                </div>
                <p className='mt-2 text-3xl font-bold text-[#F52E9C]'>{data.metrics.totalCompanies}</p>
                <p className='mt-1 text-xs text-[#A5A5A5]'>{data.metrics.totalRecruiters} active recruiters</p>
              </CardContent>
            </Card>
            <Card className='border-t-2 border-t-[#00C875]'>
              <CardContent className='pt-5'>
                <div className='flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>
                  <span>Job Postings</span>
                  <Briefcase className='size-4 text-[#00C875]' />
                </div>
                <p className='mt-2 text-3xl font-bold text-[#00C875]'>{data.metrics.activeJobs}</p>
                <p className='mt-1 text-xs text-[#A5A5A5]'>{data.metrics.totalJobs} total posted</p>
              </CardContent>
            </Card>
            <Card className='border-t-2 border-t-[#003CFF]'>
              <CardContent className='pt-5'>
                <div className='flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>
                  <span>Applications Monitored</span>
                  <FileSearch className='size-4 text-[#003CFF]' />
                </div>
                <p className='mt-2 text-3xl font-bold text-[#F5F3EB]'>{data.metrics.totalApplications}</p>
                <p className='mt-1 text-xs text-[#A5A5A5]'>Across all hiring stages</p>
              </CardContent>
            </Card>
          </div>

          <div className='grid gap-6 lg:grid-cols-2'>
            <Card>
              <CardHeader>
                <CardTitle>Most Demanded Job Skills</CardTitle>
                <CardDescription>Top skills requested by recruiters across active openings</CardDescription>
              </CardHeader>
              <CardContent>
                {(() => {
                  const maxDemand = Math.max(1, ...data.topDemandedSkills.map((s) => s.demandCount));
                  const skillRadar = data.topDemandedSkills.map((s) => ({
                    subject: s.skill,
                    target: 75,
                    actual: Math.round((s.demandCount / maxDemand) * 100),
                  }));
                  return (
                    <SkillRadarMap
                      data={skillRadar}
                      targetLabel='Market Baseline'
                      actualLabel='Job Demand Index'
                      heightClass='h-72'
                    />
                  );
                })()}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Application Pipeline Breakdown</CardTitle>
                <CardDescription>Current status distribution across all student applications</CardDescription>
              </CardHeader>
              <CardContent>
                {data.applicationsByStatus.length === 0 ? (
                  <div className='flex h-72 items-center justify-center text-sm text-[#A5A5A5]'>
                    No applications submitted yet.
                  </div>
                ) : (
                  (() => {
                    const maxStatus = Math.max(1, ...data.applicationsByStatus.map((r) => r.count));
                    const statusRadar = data.applicationsByStatus.map((row) => ({
                      subject: row.status.replace(/_/g, ' '),
                      target: 70,
                      actual: Math.round((row.count / maxStatus) * 100),
                    }));
                    return (
                      <SkillRadarMap
                        data={statusRadar}
                        targetLabel='Target Flow'
                        actualLabel='Pipeline Volume'
                        heightClass='h-72'
                      />
                    );
                  })()
                )}
              </CardContent>
            </Card>
          </div>

          <div className='grid gap-6 lg:grid-cols-2'>
            <Card>
              <CardHeader>
                <CardTitle>Registered Companies</CardTitle>
              </CardHeader>
              <CardContent className='space-y-3'>
                {data.companies.map((c) => (
                  <div key={c.id} className='flex items-center justify-between border border-white/15 bg-[#101111] p-3'>
                    <div>
                      <p className='text-sm font-bold text-[#F5F3EB]'>{c.name}</p>
                      <p className='text-xs text-[#A5A5A5]'>
                        {c.industry} · {c.location}
                      </p>
                    </div>
                    <Badge variant='blue'>{c._count.jobs} job(s)</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Platform Activity</CardTitle>
              </CardHeader>
              <CardContent className='space-y-3'>
                {data.recentApplications.map((a) => (
                  <div key={a.id} className='flex items-center justify-between border border-white/15 bg-[#101111] p-3'>
                    <div>
                      <p className='text-sm font-semibold text-[#F5F3EB]'>
                        {a.student.user.fullName} → {a.job.title}
                      </p>
                      <p className='text-xs text-[#A5A5A5]'>
                        {a.job.company.name} · {a.matchScore}% match
                      </p>
                    </div>
                    <Badge variant='purple'>{a.status.replace(/_/g, ' ')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
