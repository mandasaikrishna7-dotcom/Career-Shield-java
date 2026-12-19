'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { SyntraMark } from '@frontend/components/ui/syntra-hero';
import { ThemeToggle } from '@frontend/components/ui/theme-toggle';
import { invalidateCache } from '@frontend/lib/client-cache';
import { getDashboardPathForRole, getLoginPathForRole, type AppRole } from '@backend/lib/session';

function parseRole(value: string | null): AppRole | null {
  if (value === 'STUDENT' || value === 'RECRUITER' || value === 'ADMIN') return value;
  return null;
}

export default function ForbiddenPage() {
  const searchParams = useSearchParams();
  const requiredRole = parseRole(searchParams.get('required'));
  const queryCurrent = parseRole(searchParams.get('current'));

  const [sessionUser, setSessionUser] = useState<{
    fullName: string;
    email: string;
    role: AppRole;
  } | null>(null);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    const url = queryCurrent ? `/api/auth/me?role=${queryCurrent}` : '/api/auth/me';
    fetch(url, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setSessionUser({
            fullName: data.user.fullName,
            email: data.user.email,
            role: data.user.role,
          });
        }
      })
      .catch(() => {});
  }, [queryCurrent]);

  const activeRole = sessionUser?.role ?? queryCurrent;
  const myDashboard = activeRole ? getDashboardPathForRole(activeRole) : '/';
  const targetLogin = requiredRole ? getLoginPathForRole(requiredRole) : '/login/student';

  async function handleSwitchAccount() {
    setSwitching(true);
    invalidateCache();
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.assign(targetLogin);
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
              <ShieldAlert className='size-5' />
            </div>
            <CardTitle className='text-xl'>403 — Access Denied</CardTitle>
            <CardDescription>
              {activeRole && requiredRole
                ? `Your account role (${activeRole}) does not have permission to access ${requiredRole} routes.`
                : 'You do not have permission to access this workspace.'}
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            {sessionUser && (
              <div className='border border-white/15 bg-[#101111] px-3.5 py-2.5 text-xs text-[#A5A5A5]'>
                Signed in as <span className='font-semibold text-[#F5F3EB]'>{sessionUser.fullName}</span> (
                {sessionUser.email}) · Role: <span className='font-bold text-[#FFD500]'>{sessionUser.role}</span>
              </div>
            )}

            <div className='flex flex-col gap-2.5'>
              {activeRole && (
                <a
                  href={myDashboard}
                  className='inline-flex h-10 w-full items-center justify-center gap-2 bg-[#FFD500] px-4 text-sm font-bold text-[#101111] transition-colors hover:bg-[#ffe14d]'
                >
                  <ArrowLeft className='size-4' />
                  Go to My {activeRole.charAt(0) + activeRole.slice(1).toLowerCase()} Dashboard
                </a>
              )}

              <Button type='button' variant='outline' onClick={handleSwitchAccount} disabled={switching}>
                <LogOut className='size-4' />
                {switching
                  ? 'Signing out...'
                  : requiredRole
                    ? `Sign Out & Sign In as ${requiredRole.charAt(0) + requiredRole.slice(1).toLowerCase()}`
                    : 'Sign Out & Switch Account'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
