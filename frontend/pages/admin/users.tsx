'use client';

import { useEffect, useState } from 'react';
import { Loader2, ShieldAlert, Trash2, UserCheck } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, invalidateCache, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@frontend/components/ui/card';

interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'STUDENT' | 'RECRUITER' | 'ADMIN';
  isActive: boolean;
  createdAt: string;
  studentProfile?: { university?: string; targetRole?: string } | null;
  recruiterProfile?: { jobTitle?: string; company?: { name: string } } | null;
}

export default function AdminUsersPage() {
  const cached = getCached<AdminUser[]>('admin:users');
  const [users, setUsers] = useState<AdminUser[]>(cached ?? []);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    fetch('/api/admin/users')
      .then((r) => r.json())
      .then((d) => {
        const list = d.users ?? [];
        setCached('admin:users', list);
        setUsers(list);
      })
      .finally(() => setLoading(false));
  }, []);

  async function toggleActive(u: AdminUser) {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: u.id, isActive: !u.isActive }),
    });
    if (res.ok) {
      setUsers((prev) => {
        const next = prev.map((item) => (item.id === u.id ? { ...item, isActive: !u.isActive } : item));
        setCached('admin:users', next);
        return next;
      });
      invalidateCache('admin:overview');
      invalidateCache('recruiter:');
      invalidateCache('student:');
    }
  }

  async function deleteUser(userId: string) {
    if (!confirm('Delete this user account permanently?')) return;
    const res = await fetch(`/api/admin/users?userId=${userId}`, { method: 'DELETE' });
    if (res.ok) {
      setUsers((prev) => {
        const next = prev.filter((u) => u.id !== userId);
        setCached('admin:users', next);
        return next;
      });
      invalidateCache('admin:overview');
      invalidateCache('recruiter:');
      invalidateCache('student:');
    }
  }

  return (
    <DashboardShell role='ADMIN' title='User Management' subtitle='Inspect, activate/deactivate, or remove platform accounts.'>
      <Card>
        <CardHeader>
          <CardTitle>All Registered Accounts ({users.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className='flex h-48 items-center justify-center'>
              <Loader2 className='size-6 animate-spin text-[#FFD500]' />
            </div>
          ) : (
            <div className='divide-y divide-white/15'>
              {users.map((u) => (
                <div key={u.id} className='flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center'>
                  <div>
                    <div className='flex flex-wrap items-center gap-2'>
                      <p className='font-bold text-[#F5F3EB]'>{u.fullName}</p>
                      <Badge variant={u.role === 'ADMIN' ? 'purple' : u.role === 'RECRUITER' ? 'blue' : 'green'}>
                        {u.role}
                      </Badge>
                      <Badge variant={u.isActive ? 'outline' : 'red'}>
                        {u.isActive ? 'Active' : 'Suspended'}
                      </Badge>
                    </div>
                    <p className='mt-0.5 text-xs text-[#A5A5A5]'>
                      {u.email}
                      {u.studentProfile?.university ? ` · ${u.studentProfile.university}` : ''}
                      {u.recruiterProfile?.company?.name ? ` · ${u.recruiterProfile.company.name}` : ''}
                    </p>
                  </div>

                  {u.role !== 'ADMIN' && (
                    <div className='flex items-center gap-2'>
                      <Button size='sm' variant='outline' onClick={() => toggleActive(u)}>
                        {u.isActive ? <ShieldAlert className='size-3.5 text-[#FFD500]' /> : <UserCheck className='size-3.5 text-[#00C875]' />}
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </Button>
                      <Button size='sm' variant='outline' onClick={() => deleteUser(u.id)}>
                        <Trash2 className='size-3.5 text-[#F52E9C]' />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
