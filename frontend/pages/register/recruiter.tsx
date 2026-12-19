'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, Loader2 } from 'lucide-react';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { Input } from '@frontend/components/ui/input';
import { Label } from '@frontend/components/ui/label';
import { SyntraMark } from '@frontend/components/ui/syntra-hero';
import { ThemeToggle } from '@frontend/components/ui/theme-toggle';
import { invalidateCache } from '@frontend/lib/client-cache';

export default function RecruiterRegisterPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    jobTitle: 'Technical Recruiter',
    companyName: '',
    industry: 'Software & AI',
    companyLocation: '',
    companyWebsite: '',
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
        body: JSON.stringify({ ...form, role: 'RECRUITER' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed');
        setLoading(false);
        return;
      }
      invalidateCache();
      window.location.assign('/recruiter/dashboard');
    } catch {
      setError('Network error while creating recruiter account.');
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
            <div className='mb-2 inline-flex size-10 items-center justify-center bg-[#F52E9C] text-[#101111]'>
              <Building2 className='size-5' />
            </div>
            <CardTitle className='text-xl'>Create Recruiter Account</CardTitle>
            <CardDescription>
              Post openings, inspect candidate match scores, and manage hiring pipelines.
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
                    placeholder='Elena Vance'
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor='email'>Work Email</Label>
                  <Input
                    id='email'
                    type='email'
                    required
                    placeholder='elena@company.com'
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>

              <div className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='password'>Password (min 8 chars)</Label>
                  <Input
                    id='password'
                    type='password'
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor='jobTitle'>Your Role Title</Label>
                  <Input
                    id='jobTitle'
                    required
                    value={form.jobTitle}
                    onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                  />
                </div>
              </div>

              <div className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='companyName'>Company Name</Label>
                  <Input
                    id='companyName'
                    required
                    placeholder='ApexCloud Systems'
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor='industry'>Industry</Label>
                  <Input
                    id='industry'
                    required
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                  />
                </div>
              </div>

              <div className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='companyLocation'>Headquarters / Location</Label>
                  <Input
                    id='companyLocation'
                    required
                    placeholder='San Francisco, CA'
                    value={form.companyLocation}
                    onChange={(e) => setForm({ ...form, companyLocation: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor='companyWebsite'>Website (Optional)</Label>
                  <Input
                    id='companyWebsite'
                    type='url'
                    placeholder='https://company.com'
                    value={form.companyWebsite}
                    onChange={(e) => setForm({ ...form, companyWebsite: e.target.value })}
                  />
                </div>
              </div>

              <Button type='submit' className='w-full' size='lg' disabled={loading}>
                {loading ? <Loader2 className='size-4 animate-spin' /> : <ArrowRight className='size-4' />}
                {loading ? 'Creating Workspace...' : 'Create Recruiter Account'}
              </Button>
            </form>

            <div className='mt-5 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-[#A5A5A5]'>
              <span>
                Already have an account?{' '}
                <Link href='/login/recruiter' className='font-bold text-[#FFD500] hover:underline'>
                  Sign in
                </Link>
              </span>
              <Link href='/register/student' className='font-medium text-[#F5F3EB] hover:text-[#FFD500]'>
                Student sign up →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
