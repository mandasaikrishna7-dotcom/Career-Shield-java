'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, Plus, Save, X } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, invalidateCache } from '@frontend/lib/client-cache';
import { parseAppRole } from '@backend/lib/session';
import { Badge } from '@frontend/components/ui/badge';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { Input, Textarea } from '@frontend/components/ui/input';
import { Label } from '@frontend/components/ui/label';

type UserRole = 'STUDENT' | 'RECRUITER' | 'ADMIN';

export default function ProfileSettingsPage({ forcedRole }: { forcedRole?: UserRole }) {
  const searchParams = useSearchParams();
  const queryRole = parseAppRole(searchParams.get('role')?.toUpperCase());
  const effectivePreferredRole = forcedRole ?? queryRole;
  const cachedShellUser = effectivePreferredRole
    ? getCached<{ fullName: string; email: string; role: UserRole }>(`shell:user:${effectivePreferredRole}`)
    : null;
  const [role, setRole] = useState<UserRole>(effectivePreferredRole ?? cachedShellUser?.role ?? 'STUDENT');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Student fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [university, setUniversity] = useState('');
  const [degree, setDegree] = useState('');
  const [graduationYear, setGraduationYear] = useState('2026');
  const [gpa, setGpa] = useState('');
  const [targetRole, setTargetRole] = useState('Full Stack Developer');
  const [technicalSkills, setTechnicalSkills] = useState<string[]>([]);
  const [softSkills, setSoftSkills] = useState<string[]>([]);
  const [certifications, setCertifications] = useState<string[]>([]);
  const [techInput, setTechInput] = useState('');
  const [softInput, setSoftInput] = useState('');
  const [certInput, setCertInput] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');

  // Recruiter fields
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [companyLocation, setCompanyLocation] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');

  useEffect(() => {
    const meUrl = effectivePreferredRole ? `/api/auth/me?role=${effectivePreferredRole}` : '/api/auth/me';
    fetch(meUrl, { cache: 'no-store' })
      .then((r) => {
        if (r.status === 401) {
          if (effectivePreferredRole) {
            invalidateCache(`${effectivePreferredRole.toLowerCase()}:`);
          } else {
            invalidateCache();
          }
          const loginPath =
            effectivePreferredRole === 'ADMIN'
              ? '/login/admin'
              : effectivePreferredRole === 'RECRUITER'
                ? '/login/recruiter'
                : '/login/student';
          window.location.assign(loginPath);
          return null;
        }
        return r.json();
      })
      .then(async (authData) => {
        const u = authData?.user;
        if (!u) return;
        setRole(u.role);
        setFullName(u.fullName || '');
        setEmail(u.email || '');

        if (u.role === 'STUDENT') {
          const p = u.studentProfile || {};
          setHeadline(p.headline || '');
          setBio(p.bio || '');
          setUniversity(p.university || '');
          setDegree(p.degree || '');
          setGraduationYear(p.graduationYear ? String(p.graduationYear) : '2026');
          setGpa(p.gpa ? String(p.gpa) : '');
          setTargetRole(p.targetRole || 'Full Stack Developer');
          setTechnicalSkills(p.technicalSkills || []);
          setSoftSkills(p.softSkills || []);
          setCertifications(p.certifications || []);
          setGithubUrl(p.githubUrl || '');
          setLinkedinUrl(p.linkedinUrl || '');
        } else if (u.role === 'RECRUITER') {
          const rp = u.recruiterProfile || {};
          setJobTitle(rp.jobTitle || '');
          setLinkedinUrl(rp.linkedinUrl || '');
          setCompanyName(rp.company?.name || '');
          setIndustry(rp.company?.industry || '');
          setCompanyLocation(rp.company?.location || '');
          setCompanyWebsite(rp.company?.website || '');
        }
      })
      .finally(() => setLoading(false));
  }, [effectivePreferredRole]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    if (role === 'STUDENT') {
      const res = await fetch('/api/student/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          headline,
          bio,
          university,
          degree,
          graduationYear: Number(graduationYear) || null,
          gpa: gpa ? Number(gpa) : null,
          targetRole,
          technicalSkills,
          softSkills,
          certifications,
          githubUrl: githubUrl || null,
          linkedinUrl: linkedinUrl || null,
        }),
      });
      if (res.ok) {
        invalidateCache();
        setMessage('Student profile updated successfully!');
      } else {
        setMessage('Failed to save student profile.');
      }
    } else if (role === 'RECRUITER') {
      const res = await fetch('/api/recruiter/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          jobTitle,
          linkedinUrl,
          companyName,
          industry,
          location: companyLocation,
          website: companyWebsite,
        }),
      });
      if (res.ok) {
        invalidateCache();
        setMessage('Recruiter & company settings updated!');
      } else {
        setMessage('Failed to update recruiter profile.');
      }
    } else if (role === 'ADMIN') {
      const res = await fetch('/api/auth/me?role=ADMIN', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName }),
      });
      if (res.ok) {
        invalidateCache();
        setMessage('Admin account name updated!');
      } else {
        setMessage('Failed to update admin account.');
      }
    }

    setSaving(false);
  }

  return (
    <DashboardShell
      role={role}
      title='Profile Settings'
      subtitle='Keep your academic, technical, or company credentials up to date.'
    >
      {loading ? (
        <div className='flex h-64 items-center justify-center'>
          <Loader2 className='size-7 animate-spin text-[#FFD500]' />
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{role === 'RECRUITER' ? 'Recruiter & Company Profile' : 'Account & Career Profile'}</CardTitle>
            <CardDescription>{email}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSettings} className='space-y-5'>
              {message && (
                <div className='border border-[#00C875] bg-[#00C875]/15 px-4 py-2.5 text-sm text-[#00C875]'>
                  {message}
                </div>
              )}

              <div className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <Label>Full Name</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input value={email} disabled />
                </div>
              </div>

              {role === 'STUDENT' && (
                <>
                  <div>
                    <Label>Headline</Label>
                    <Input
                      placeholder='Final-Year CS Student | Full-Stack Developer'
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Bio</Label>
                    <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
                  </div>

                  <div className='grid gap-4 sm:grid-cols-4'>
                    <div className='sm:col-span-2'>
                      <Label>University</Label>
                      <Input value={university} onChange={(e) => setUniversity(e.target.value)} />
                    </div>
                    <div>
                      <Label>Degree</Label>
                      <Input value={degree} onChange={(e) => setDegree(e.target.value)} />
                    </div>
                    <div>
                      <Label>GPA</Label>
                      <Input type='number' step='0.01' min='0' max='4.5' value={gpa} onChange={(e) => setGpa(e.target.value)} />
                    </div>
                  </div>

                  <div className='grid gap-4 sm:grid-cols-3'>
                    <div>
                      <Label>Graduation Year</Label>
                      <Input type='number' value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} />
                    </div>
                    <div>
                      <Label>Target Career Role</Label>
                      <select
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        className='h-10 w-full rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
                      >
                        <option value='Full Stack Developer'>Full Stack Developer</option>
                        <option value='AI / Machine Learning Engineer'>AI / Machine Learning Engineer</option>
                        <option value='Cloud & DevOps Engineer'>Cloud & DevOps Engineer</option>
                      </select>
                    </div>
                    <div>
                      <Label>GitHub URL</Label>
                      <Input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder='https://github.com/...' />
                    </div>
                  </div>

                  {/* Technical Skills */}
                  <div className='border border-white/15 bg-[#101111] p-4'>
                    <Label>Technical Skills</Label>
                    <div className='flex gap-2'>
                      <Input
                        placeholder='Add technical skill (e.g. React, PostgreSQL)'
                        value={techInput}
                        onChange={(e) => setTechInput(e.target.value)}
                      />
                      <Button
                        type='button'
                        variant='secondary'
                        onClick={() => {
                          if (techInput.trim() && !technicalSkills.includes(techInput.trim())) {
                            setTechnicalSkills([...technicalSkills, techInput.trim()]);
                          }
                          setTechInput('');
                        }}
                      >
                        <Plus className='size-4' /> Add
                      </Button>
                    </div>
                    <div className='mt-3 flex flex-wrap gap-2'>
                      {technicalSkills.map((s) => (
                        <Badge key={s} variant='blue'>
                          {s}
                          <button
                            type='button'
                            onClick={() => setTechnicalSkills(technicalSkills.filter((x) => x !== s))}
                            className='ml-1 cursor-pointer'
                          >
                            <X className='size-3' />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Soft Skills & Certifications */}
                  <div className='grid gap-4 md:grid-cols-2'>
                    <div className='border border-white/15 bg-[#101111] p-4'>
                      <Label>Soft Skills</Label>
                      <div className='flex gap-2'>
                        <Input
                          placeholder='Add soft skill (e.g. Leadership)'
                          value={softInput}
                          onChange={(e) => setSoftInput(e.target.value)}
                        />
                        <Button
                          type='button'
                          variant='secondary'
                          onClick={() => {
                            if (softInput.trim() && !softSkills.includes(softInput.trim())) {
                              setSoftSkills([...softSkills, softInput.trim()]);
                            }
                            setSoftInput('');
                          }}
                        >
                          Add
                        </Button>
                      </div>
                      <div className='mt-3 flex flex-wrap gap-2'>
                        {softSkills.map((s) => (
                          <Badge key={s} variant='purple'>
                            {s}
                            <button
                              type='button'
                              onClick={() => setSoftSkills(softSkills.filter((x) => x !== s))}
                              className='ml-1 cursor-pointer'
                            >
                              <X className='size-3' />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className='border border-white/15 bg-[#101111] p-4'>
                      <Label>Certifications</Label>
                      <div className='flex gap-2'>
                        <Input
                          placeholder='Add certification'
                          value={certInput}
                          onChange={(e) => setCertInput(e.target.value)}
                        />
                        <Button
                          type='button'
                          variant='secondary'
                          onClick={() => {
                            if (certInput.trim() && !certifications.includes(certInput.trim())) {
                              setCertifications([...certifications, certInput.trim()]);
                            }
                            setCertInput('');
                          }}
                        >
                          Add
                        </Button>
                      </div>
                      <div className='mt-3 flex flex-wrap gap-2'>
                        {certifications.map((c) => (
                          <Badge key={c} variant='green'>
                            {c}
                            <button
                              type='button'
                              onClick={() => setCertifications(certifications.filter((x) => x !== c))}
                              className='ml-1 cursor-pointer'
                            >
                              <X className='size-3' />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {role === 'RECRUITER' && (
                <div className='grid gap-4 sm:grid-cols-2'>
                  <div>
                    <Label>Your Job Title</Label>
                    <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
                  </div>
                  <div>
                    <Label>Company Name</Label>
                    <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                  </div>
                  <div>
                    <Label>Industry</Label>
                    <Input value={industry} onChange={(e) => setIndustry(e.target.value)} />
                  </div>
                  <div>
                    <Label>Company Location</Label>
                    <Input value={companyLocation} onChange={(e) => setCompanyLocation(e.target.value)} />
                  </div>
                  <div className='sm:col-span-2'>
                    <Label>Company Website</Label>
                    <Input value={companyWebsite} onChange={(e) => setCompanyWebsite(e.target.value)} />
                  </div>
                </div>
              )}

              <div className='flex justify-end'>
                <Button type='submit' disabled={saving}>
                  {saving ? <Loader2 className='size-4 animate-spin' /> : <Save className='size-4' />}
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </DashboardShell>
  );
}
