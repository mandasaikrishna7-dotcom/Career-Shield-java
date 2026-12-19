'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Save, X } from 'lucide-react';
import { invalidateCache } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { Input, Textarea } from '@frontend/components/ui/input';
import { Label } from '@frontend/components/ui/label';

export interface SkillDraft {
  skillName: string;
  requirementType: 'REQUIRED' | 'OPTIONAL';
  category: 'TECHNICAL' | 'SOFT' | 'TOOL' | 'CERTIFICATION';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface JobFormInitial {
  id?: string;
  title: string;
  description: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site';
  employmentType: 'Full-time' | 'Internship' | 'Part-time' | 'Contract';
  experienceLevel: 'Internship' | 'Entry Level' | 'Associate' | 'Mid Level';
  minEducation: string;
  minExperienceYrs: number;
  salaryMin: string;
  salaryMax: string;
  skills: SkillDraft[];
}

export function JobForm({ initial }: { initial?: JobFormInitial }) {
  const router = useRouter();
  const [form, setForm] = useState<JobFormInitial>(
    initial ?? {
      title: '',
      description: '',
      location: 'San Francisco, CA',
      workMode: 'Hybrid',
      employmentType: 'Full-time',
      experienceLevel: 'Entry Level',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: '90000',
      salaryMax: '120000',
      skills: [
        { skillName: 'React', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
        { skillName: 'TypeScript', requirementType: 'REQUIRED', category: 'TECHNICAL', priority: 'HIGH' },
        { skillName: 'PostgreSQL', requirementType: 'OPTIONAL', category: 'TECHNICAL', priority: 'MEDIUM' },
      ],
    }
  );

  const [newSkill, setNewSkill] = useState('');
  const [reqType, setReqType] = useState<'REQUIRED' | 'OPTIONAL'>('REQUIRED');
  const [skillCat, setSkillCat] = useState<'TECHNICAL' | 'SOFT' | 'TOOL'>('TECHNICAL');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function addSkill() {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (form.skills.some((s) => s.skillName.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkill('');
      return;
    }
    setForm({
      ...form,
      skills: [
        ...form.skills,
        {
          skillName: trimmed,
          requirementType: reqType,
          category: skillCat,
          priority: reqType === 'REQUIRED' ? 'HIGH' : 'MEDIUM',
        },
      ],
    });
    setNewSkill('');
  }

  function removeSkill(name: string) {
    setForm({ ...form, skills: form.skills.filter((s) => s.skillName !== name) });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');

    const payload = {
      title: form.title,
      description: form.description,
      location: form.location,
      workMode: form.workMode,
      employmentType: form.employmentType,
      experienceLevel: form.experienceLevel,
      minEducation: form.minEducation,
      minExperienceYrs: Number(form.minExperienceYrs) || 0,
      salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
      salaryMax: form.salaryMax ? Number(form.salaryMax) : null,
      skills: form.skills,
    };

    const url = initial?.id ? `/api/recruiter/jobs/${initial.id}` : '/api/recruiter/jobs';
    const method = initial?.id ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to save job posting');
      setSaving(false);
      return;
    }

    invalidateCache('recruiter:');
    invalidateCache('admin:');
    invalidateCache('student:');
    router.push('/recruiter/dashboard');
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{initial?.id ? 'Edit Job Posting' : 'Post New Job Opening'}</CardTitle>
        <CardDescription>
          Define required and optional skills so Career Shield can compute accurate candidate match scores.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className='space-y-5'>
          {error && (
            <div className='border border-[#F52E9C] bg-[#F52E9C]/15 px-4 py-2.5 text-sm text-[#FF9BD2]'>
              {error}
            </div>
          )}

          <div className='grid gap-4 sm:grid-cols-2'>
            <div>
              <Label htmlFor='title'>Job Title</Label>
              <Input
                id='title'
                required
                placeholder='Full Stack Software Engineer'
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor='location'>Location</Label>
              <Input
                id='location'
                required
                placeholder='San Francisco, CA'
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label htmlFor='description'>Job Description</Label>
            <Textarea
              id='description'
              required
              minLength={20}
              placeholder='Describe responsibilities, engineering stack, and team collaboration...'
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className='grid gap-4 sm:grid-cols-4'>
            <div>
              <Label>Work Mode</Label>
              <select
                value={form.workMode}
                onChange={(e) => setForm({ ...form, workMode: e.target.value as JobFormInitial['workMode'] })}
                className='h-10 w-full rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
              >
                <option value='Hybrid'>Hybrid</option>
                <option value='Remote'>Remote</option>
                <option value='On-site'>On-site</option>
              </select>
            </div>
            <div>
              <Label>Employment Type</Label>
              <select
                value={form.employmentType}
                onChange={(e) =>
                  setForm({ ...form, employmentType: e.target.value as JobFormInitial['employmentType'] })
                }
                className='h-10 w-full rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
              >
                <option value='Full-time'>Full-time</option>
                <option value='Internship'>Internship</option>
                <option value='Part-time'>Part-time</option>
                <option value='Contract'>Contract</option>
              </select>
            </div>
            <div>
              <Label>Min Salary (USD)</Label>
              <Input
                type='number'
                value={form.salaryMin}
                onChange={(e) => setForm({ ...form, salaryMin: e.target.value })}
              />
            </div>
            <div>
              <Label>Max Salary (USD)</Label>
              <Input
                type='number'
                value={form.salaryMax}
                onChange={(e) => setForm({ ...form, salaryMax: e.target.value })}
              />
            </div>
          </div>

          {/* Skills Builder */}
          <div className='border border-white/15 bg-[#101111] p-4'>
            <Label>Required & Optional Skills</Label>
            <div className='flex flex-col gap-2 sm:flex-row'>
              <Input
                placeholder='Add skill (e.g. Node.js, PostgreSQL, Communication)'
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill();
                  }
                }}
              />
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as 'REQUIRED' | 'OPTIONAL')}
                className='h-10 rounded-none border border-white/20 bg-[#161718] px-3 text-sm text-[#F5F3EB]'
              >
                <option value='REQUIRED'>Required</option>
                <option value='OPTIONAL'>Optional</option>
              </select>
              <select
                value={skillCat}
                onChange={(e) => setSkillCat(e.target.value as 'TECHNICAL' | 'SOFT' | 'TOOL')}
                className='h-10 rounded-none border border-white/20 bg-[#161718] px-3 text-sm text-[#F5F3EB]'
              >
                <option value='TECHNICAL'>Technical</option>
                <option value='TOOL'>Tool</option>
                <option value='SOFT'>Soft Skill</option>
              </select>
              <Button type='button' variant='secondary' onClick={addSkill}>
                <Plus className='size-4' /> Add
              </Button>
            </div>

            <div className='mt-3 flex flex-wrap gap-2'>
              {form.skills.map((s) => (
                <Badge key={s.skillName} variant={s.requirementType === 'REQUIRED' ? 'blue' : 'outline'}>
                  {s.skillName} · {s.requirementType.toLowerCase()}
                  <button
                    type='button'
                    onClick={() => removeSkill(s.skillName)}
                    className='ml-1 hover:text-[#F52E9C] cursor-pointer'
                    aria-label={`Remove ${s.skillName}`}
                  >
                    <X className='size-3' />
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          <div className='flex justify-end gap-3'>
            <Button type='button' variant='outline' onClick={() => router.back()}>
              Cancel
            </Button>
            <Button type='submit' disabled={saving}>
              {saving ? <Loader2 className='size-4 animate-spin' /> : <Save className='size-4' />}
              {saving ? 'Saving...' : initial?.id ? 'Update Job Posting' : 'Publish Job Posting'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
