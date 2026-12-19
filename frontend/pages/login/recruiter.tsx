'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Briefcase, Loader2, LogIn } from 'lucide-react';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { Input } from '@frontend/components/ui/input';
import { Label } from '@frontend/components/ui/label';
import { SyntraMark } from '@frontend/components/ui/syntra-hero';
import { ThemeToggle } from '@frontend/components/ui/theme-toggle';
import { invalidateCache } from '@frontend/lib/client-cache';
import { getDashboardPathForRole, type AppRole } from '@backend/lib/session';

export default function RecruiterLoginPage() {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeSession, setActiveSession] = useState<{ fullName: string; role: AppRole } | null>(null);

  useEffect(() => {
    fetch('/api/auth/me?role=RECRUITER', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user?.role === 'RECRUITER') {
          setActiveSession({ fullName: data.user.fullName, role: data.user.role });
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, expectedRole: 'RECRUITER' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        setLoading(false);
        return;
      }

      invalidateCache();
      const safeNext =
        nextParam && (nextParam.startsWith('/recruiter') || nextParam.startsWith('/settings'))
          ? nextParam
          : '/recruiter/dashboard';
      window.location.assign(safeNext);
    } catch {
      setError('Network error while signing in.');
      setLoading(false);
    }
  }

  return (
    <div className='ox-grid-bg relative flex min-h-screen flex-col justify-center bg-[#101111] px-4 py-12 text-[#F5F3EB] sm:px-6'>
      <div className='fixed right-4 top-4 z-50'>
        <ThemeToggle />
      </div>
      <div className='mx-auto w-full max-w-md'>
        <Link href='/' className='mb-6 flex items-center justify-center gap-3'>
          <span className='grid size-9 place-items-center bg-[#FFD500]'>
            <SyntraMark className='size-6' />
          </span>
          <span className='text-xl font-bold tracking-tight text-[#F5F3EB]'>Career Shield</span>
        </Link>

        <Card className='border-white/20'>
          <CardHeader>
            <div className='mb-2 inline-flex size-10 items-center justify-center bg-[#F52E9C] text-[#101111]'>
              <Briefcase className='size-5' />
            </div>
            <CardTitle className='text-xl'>Recruiter Sign In</CardTitle>
            <CardDescription>Manage job openings and AI-matched student applicants.</CardDescription>
          </CardHeader>
          <CardContent>
            {activeSession && (
              <div className='mb-4 flex items-center justify-between gap-2 border border-[#003CFF] bg-[#003CFF]/15 px-3.5 py-2.5 text-xs text-[#F5F3EB]'>
                <span>
                  Signed in as <strong>{activeSession.fullName}</strong> ({activeSession.role}).
                </span>
                <a href={getDashboardPathForRole(activeSession.role)} className='font-bold text-[#FFD500] underline'>
                  Open dashboard
                </a>
              </div>
            )}

            <form onSubmit={handleSubmit} className='space-y-4'>
              {error && (
                <div className='border border-[#F52E9C] bg-[#F52E9C]/15 px-3.5 py-2.5 text-sm text-[#FF9BD2]'>
                  {error}
                </div>
              )}

              <div>
                <Label htmlFor='email'>Work Email</Label>
                <Input
                  id='email'
                  type='email'
                  required
                  placeholder='recruiter@apexcloud.com'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor='password'>Password</Label>
                <Input
                  id='password'
                  type='password'
                  required
                  placeholder='••••••••'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type='submit' className='w-full' size='lg' disabled={loading}>
                {loading ? <Loader2 className='size-4 animate-spin' /> : <LogIn className='size-4' />}
                {loading ? 'Signing in...' : 'Sign In to Recruiter Portal'}
              </Button>
            </form>

            <div className='mt-5 border border-white/15 bg-[#101111] p-3 text-xs text-[#A5A5A5]'>
              <p className='font-semibold text-[#F5F3EB]'>Seeded Recruiter (Password: CareerShield@123)</p>
              <button
                type='button'
                onClick={() => {
                  setEmail('recruiter@apexcloud.com');
                  setPassword('CareerShield@123');
                }}
                className='mt-2 border border-[#F52E9C] bg-[#F52E9C] px-2.5 py-1 font-bold text-[#101111] hover:bg-[#ff4fb0] cursor-pointer'
              >
                Fill ApexCloud Recruiter Demo
              </button>
            </div>

            <div className='mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4 text-xs text-[#A5A5A5]'>
              <Link href='/register/recruiter' className='font-bold text-[#FFD500] hover:underline'>
                Create recruiter account
              </Link>
              <div className='flex items-center gap-3'>
                <Link href='/login/student' className='font-medium text-[#F5F3EB] hover:text-[#FFD500]'>
                  Student login →
                </Link>
                <Link href='/login/admin' className='font-medium text-[#F5F3EB] hover:text-[#FFD500]'>
                  Admin login →
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
