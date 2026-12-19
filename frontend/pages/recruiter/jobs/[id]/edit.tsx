'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { JobForm, type JobFormInitial } from '@frontend/components/recruiter/JobForm';

export default function EditJobPage() {
  const params = useParams<{ id: string }>();
  const [initial, setInitial] = useState<JobFormInitial | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/recruiter/jobs/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        const j = data.job;
        if (j) {
          setInitial({
            id: j.id,
            title: j.title,
            description: j.description,
            location: j.location,
            workMode: j.workMode,
            employmentType: j.employmentType,
            experienceLevel: j.experienceLevel,
            minEducation: j.minEducation || "Bachelor's",
            minExperienceYrs: j.minExperienceYrs || 0,
            salaryMin: j.salaryMin ? String(j.salaryMin) : '',
            salaryMax: j.salaryMax ? String(j.salaryMax) : '',
            skills: j.skills ?? [],
          });
        }
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  return (
    <DashboardShell role='RECRUITER' title='Edit Job Opening' subtitle='Update role details and skill requirements.'>
      {loading ? (
        <div className='flex h-64 items-center justify-center'>
          <Loader2 className='size-7 animate-spin text-[#FFD500]' />
        </div>
      ) : initial ? (
        <JobForm initial={initial} />
      ) : (
        <p className='text-sm text-[#A5A5A5]'>Job posting not found.</p>
      )}
    </DashboardShell>
  );
}
