'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, GraduationCap, Loader2 } from 'lucide-react';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { Input } from '@frontend/components/ui/input';
import { Label } from '@frontend/components/ui/label';
import { SyntraMark } from '@frontend/components/ui/syntra-hero';
import { ThemeToggle } from '@frontend/components/ui/theme-toggle';
import { invalidateCache } from '@frontend/lib/client-cache';

export default function StudentRegisterPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    university: '',
    degree: 'B.S. Computer Science',
    major: 'Computer Science',
    graduationYear: '2026',
    targetRole: 'Full Stack Developer',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, role: 'STUDENT' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed');
        setLoading(false);
        return;
      }
      invalidateCache();
      window.location.assign('/student/dashboard');
    } catch {
      setError('Network error while creating your account.');
      setLoading(false);
    }
  }

  return (
    <div className='ox-grid-bg relative flex min-h-screen flex-col justify-center bg-[#101111] px-4 py-12 text-[#F5F3EB] sm:px-6'>
      <div className='fixed right-4 top-4 z-50'>
        <ThemeToggle />
      </div>
      <div className='mx-auto w-full max-w-lg'>
        <Link href='/' className='mb-6 flex items-center justify-center gap-3'>
          <span className='grid size-9 place-items-center bg-[#FFD500]'>
            <SyntraMark className='size-6' />
          </span>
          <span className='text-xl font-bold tracking-tight text-[#F5F3EB]'>Career Shield</span>
        </Link>

        <Card className='border-white/20'>
          <CardHeader>
            <div className='mb-2 inline-flex size-10 items-center justify-center bg-[#003CFF] text-white'>
              <GraduationCap className='size-5' />
            </div>
            <CardTitle className='text-xl'>Create Student Account</CardTitle>
            <CardDescription>
              Analyze your resume, discover matching careers, and close skill gaps.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className='space-y-4'>
              {error && (
                <div className='border border-[#F52E9C] bg-[#F52E9C]/15 px-3.5 py-2.5 text-sm text-[#FF9BD2]'>
                  {error}
                </div>
              )}

              <div className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='fullName'>Full Name</Label>
                  <Input
                    id='fullName'
                    required
                    placeholder='Maya Lin'
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor='email'>College Email</Label>
                  <Input
                    id='email'
                    type='email'
                    required
                    placeholder='maya@university.edu'
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor='password'>Password (min 8 chars)</Label>
                <Input
                  id='password'
                  type='password'
                  required
                  minLength={8}
                  placeholder='••••••••'
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              <div className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='university'>University / College</Label>
                  <Input
                    id='university'
                    required
                    placeholder='San Jose State University'
                    value={form.university}
                    onChange={(e) => setForm({ ...form, university: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor='degree'>Degree</Label>
                  <Input
                    id='degree'
                    required
                    value={form.degree}
                    onChange={(e) => setForm({ ...form, degree: e.target.value })}
                  />
                </div>
              </div>

              <div className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='graduationYear'>Graduation Year</Label>
                  <Input
                    id='graduationYear'
                    type='number'
                    min={2020}
                    max={2035}
                    value={form.graduationYear}
                    onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor='targetRole'>Target Career Role</Label>
                  <select
                    id='targetRole'
                    value={form.targetRole}
                    onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                    className='flex h-10 w-full rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
                  >
                    <option value='Full Stack Developer'>Full Stack Developer</option>
                    <option value='AI / Machine Learning Engineer'>AI / Machine Learning Engineer</option>
                    <option value='Cloud & DevOps Engineer'>Cloud & DevOps Engineer</option>
                  </select>
                </div>
              </div>

              <Button type='submit' className='w-full' size='lg' disabled={loading}>
                {loading ? <Loader2 className='size-4 animate-spin' /> : <ArrowRight className='size-4' />}
                {loading ? 'Creating Account...' : 'Create Student Account'}
              </Button>
            </form>

            <div className='mt-5 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-[#A5A5A5]'>
              <span>
                Already registered?{' '}
                <Link href='/login/student' className='font-bold text-[#FFD500] hover:underline'>
                  Sign in
                </Link>
              </span>
              <Link href='/register/recruiter' className='font-medium text-[#F5F3EB] hover:text-[#FFD500]'>
                Recruiter sign up →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
