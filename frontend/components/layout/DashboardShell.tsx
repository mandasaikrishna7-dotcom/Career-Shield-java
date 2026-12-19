'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  ClipboardCheck,
  Compass,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Shield,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@frontend/lib/utils';
import { getCached, invalidateCache, setCached } from '@frontend/lib/client-cache';
import { getLoginPathForRole } from '@backend/lib/session';
import { SyntraMark } from '@frontend/components/ui/syntra-hero';
import { ThemeToggle } from '@frontend/components/ui/theme-toggle';

type Role = 'STUDENT' | 'RECRUITER' | 'ADMIN';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  STUDENT: [
    { label: 'Dashboard', href: '/student/dashboard', icon: LayoutDashboard },
    { label: 'Resume Analyzer', href: '/student/resume', icon: FileSearch },
    { label: 'Job Recommendations', href: '/student/jobs', icon: Sparkles },
    { label: 'Skill Gap Analysis', href: '/student/skill-gap', icon: Target },
    { label: 'Learning Roadmap', href: '/student/roadmap', icon: Compass },
    { label: 'Saved Jobs', href: '/student/saved-jobs', icon: Bookmark },
    { label: 'Applications', href: '/student/applications', icon: ClipboardCheck },
    { label: 'Profile Settings', href: '/student/settings', icon: Settings },
  ],
  RECRUITER: [
    { label: 'Recruiter Overview', href: '/recruiter/dashboard', icon: LayoutDashboard },
    { label: 'Create Job Posting', href: '/recruiter/jobs/new', icon: PlusCircle },
    { label: 'Manage Applicants', href: '/recruiter/applicants', icon: Users },
    { label: 'Company & Profile', href: '/recruiter/settings', icon: Settings },
  ],
  ADMIN: [
    { label: 'Admin Analytics', href: '/admin/dashboard', icon: Shield },
    { label: 'User Management', href: '/admin/users', icon: Users },
    { label: 'Job Management', href: '/admin/jobs', icon: Briefcase },
    { label: 'Platform Settings', href: '/admin/settings', icon: Settings },
  ],
};

const ROUTE_META: Record<string, { title: string; subtitle: string }> = {
  '/student/dashboard': {
    title: 'Student Dashboard',
    subtitle: 'Track your resume score, top AI-matched roles, and skill-gap readiness.',
  },
  '/student/resume': {
    title: 'AI Resume Analyzer',
    subtitle: 'Upload a PDF or DOCX resume to extract verified skills, audit quality, and uncover missing competencies.',
  },
  '/student/jobs': {
    title: 'AI Job Recommendations',
    subtitle: 'Explainable job matches ranked deterministically against your profile and resume.',
  },
  '/student/skill-gap': {
    title: 'Skill Gap Analysis',
    subtitle: 'Compare your verified skills against target career roles or specific job openings.',
  },
  '/student/roadmap': {
    title: 'Personalized Learning Roadmap',
    subtitle: 'Sequenced Beginner → Intermediate → Advanced learning plan tailored to your missing skills.',
  },
  '/student/saved-jobs': {
    title: 'Saved Jobs',
    subtitle: 'Bookmarks you are preparing for or planning to apply to.',
  },
  '/student/applications': {
    title: 'Application Tracking',
    subtitle: 'Real-time hiring status updates from recruiters across all submitted applications.',
  },
  '/student/settings': {
    title: 'Profile Settings',
    subtitle: 'Keep your academic, technical, and career preferences up to date.',
  },
  '/recruiter/dashboard': {
    title: 'Recruiter Dashboard',
    subtitle: 'Manage job openings and matched candidates for your organization.',
  },
  '/recruiter/jobs/new': {
    title: 'Create Job Opening',
    subtitle: 'Publish a role with required and optional skills for intelligent candidate matching.',
  },
  '/recruiter/applicants': {
    title: 'Manage Applicants',
    subtitle: 'Review candidate resumes, skills, AI match percentages, and update hiring statuses.',
  },
  '/recruiter/settings': {
    title: 'Company & Profile Settings',
    subtitle: 'Keep your recruiter credentials and company details up to date.',
  },
  '/admin/dashboard': {
    title: 'Admin Analytics & Governance',
    subtitle: 'Platform-wide telemetry across students, recruiters, companies, and hiring pipelines.',
  },
  '/admin/users': {
    title: 'User Management',
    subtitle: 'Inspect, activate/deactivate, or remove platform accounts.',
  },
  '/admin/jobs': {
    title: 'Job Moderation & Management',
    subtitle: 'Audit posted roles and remove duplicate or inappropriate job listings.',
  },
  '/admin/settings': {
    title: 'Platform Admin Settings',
    subtitle: 'Manage your administrator display profile.',
  },
  '/settings': {
    title: 'Profile & Account Settings',
    subtitle: 'Update your profile, skills, and career preferences used by the AI matching engine.',
  },
};

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  link?: string | null;
  createdAt: string;
}

interface CachedUser {
  fullName: string;
  email: string;
  role: Role;
}

interface DashboardLayoutContextValue {
  setHeader: (title: string, subtitle?: string) => void;
}

const DashboardLayoutContext = createContext<DashboardLayoutContextValue | null>(null);

function DashboardFrame({
  role,
  title,
  subtitle,
  children,
}: {
  role: Role;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const userCacheKey = `shell:user:${role}`;
  const notifCacheKey = `shell:notifications:${role}`;
  const [userName, setUserName] = useState<string>(() => getCached<CachedUser>(userCacheKey)?.fullName ?? '');
  const [userEmail, setUserEmail] = useState<string>(() => getCached<CachedUser>(userCacheKey)?.email ?? '');
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    () => getCached<NotificationItem[]>(notifCacheKey) ?? []
  );
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = NAV_BY_ROLE[role];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    setPendingHref(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/settings') return;
    navItems.forEach((item) => {
      router.prefetch(item.href);
    });
  }, [navItems, pathname, router]);

  useEffect(() => {
    let active = true;

    async function syncSession() {
      try {
        const res = await fetch(`/api/auth/me?role=${role}`, { cache: 'no-store' });
        if (!active) return;
        if (res.status === 401) {
          invalidateCache(`${role.toLowerCase()}:`);
          invalidateCache(`shell:user:${role}`);
          invalidateCache(`shell:notifications:${role}`);
          window.location.assign(getLoginPathForRole(role));
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.user) return;

        if (pathname !== '/settings' && data.user.role !== role) {
          invalidateCache(`${role.toLowerCase()}:`);
          window.location.assign(`/403?required=${role}&current=${data.user.role}`);
          return;
        }

        const nextUser: CachedUser = {
          fullName: data.user.fullName,
          email: data.user.email,
          role: data.user.role,
        };
        setCached(userCacheKey, nextUser);
        setUserName(nextUser.fullName);
        setUserEmail(nextUser.email);
      } catch {
        // Ignore transient network errors
      }
    }

    syncSession();

    const onFocus = () => {
      syncSession();
    };
    window.addEventListener('focus', onFocus);

    fetch(`/api/notifications?role=${role}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.notifications) return;
        setCached(notifCacheKey, data.notifications);
        setNotifications(data.notifications);
      })
      .catch(() => {});

    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
    };
  }, [notifCacheKey, pathname, role, userCacheKey]);

  async function handleLogout() {
    invalidateCache(`${role.toLowerCase()}:`);
    invalidateCache(`shell:user:${role}`);
    invalidateCache(`shell:notifications:${role}`);
    await fetch(`/api/auth/logout?role=${role}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    window.location.assign(getLoginPathForRole(role));
  }

  async function markAllRead() {
    setNotifications([]);
    setCached(notifCacheKey, []);
    setNotifOpen(false);
    await fetch(`/api/notifications?role=${role}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
  }

  async function markOneRead(id: string) {
    setNotifications((prev) => {
      const next = prev.filter((n) => n.id !== id);
      setCached(notifCacheKey, next);
      return next;
    });
    setNotifOpen(false);
    await fetch(`/api/notifications?role=${role}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
  }

  const sidebarContent = (
    <div className='flex h-full flex-col justify-between bg-[#101111] px-4 py-5 text-[#F5F3EB]'>
      <div>
        <Link href='/' className='flex items-center gap-3 px-2 pb-6'>
          <span className='grid size-8 place-items-center bg-[#FFD500]'>
            <SyntraMark className='size-5' />
          </span>
          <div>
            <span className='block text-base font-bold tracking-tight text-[#F5F3EB]'>Career Shield</span>
            <span className='block text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFD500]'>
              {role} Workspace
            </span>
          </div>
        </Link>

        <nav className='space-y-1'>
          {navItems.map((item) => {
            const Icon = item.icon;
            const routeMatches = pathname === item.href || pathname.startsWith(item.href + '/');
            const active = pendingHref ? pendingHref === item.href : routeMatches;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onMouseEnter={() => router.prefetch(item.href)}
                onClick={() => {
                  if (!routeMatches) setPendingHref(item.href);
                  setMobileOpen(false);
                }}
                className={cn(
                  'flex items-center justify-between gap-3 border px-3 py-2.5 text-sm font-semibold transition-colors duration-150',
                  active
                    ? 'border-[#003CFF] bg-[#003CFF] text-white'
                    : 'border-transparent text-[#A5A5A5] hover:border-white/15 hover:bg-[#161718] hover:text-[#F5F3EB]'
                )}
              >
                <span className='flex items-center gap-3'>
                  <Icon className={cn('size-4 shrink-0 transition-colors duration-150', active ? 'text-[#FFD500]' : 'text-[#A5A5A5]')} />
                  {item.label}
                </span>
                {pendingHref === item.href && !routeMatches && (
                  <span className='size-1.5 bg-[#FFD500] animate-pulse' />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className='border-t border-white/15 pt-4'>
        <div className='mb-3 border border-white/15 bg-[#161718] px-3 py-2.5'>
          <p className='truncate text-sm font-semibold text-[#F5F3EB]'>{userName || 'Signed In User'}</p>
          <p className='truncate text-xs text-[#A5A5A5]'>{userEmail || role}</p>
        </div>
        <button
          type='button'
          onClick={handleLogout}
          className='flex w-full items-center gap-2.5 border border-transparent px-3 py-2 text-sm font-semibold text-[#A5A5A5] transition-colors hover:border-[#F52E9C]/60 hover:bg-[#F52E9C]/15 hover:text-[#F52E9C] cursor-pointer'
        >
          <LogOut className='size-4' />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className='min-h-screen bg-[#101111] text-[#F5F3EB]'>
      {/* Desktop Sidebar */}
      <aside className='fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/15 bg-[#101111] lg:block'>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className='fixed inset-0 z-50 lg:hidden'>
          <div className='fixed inset-0 bg-black/70 backdrop-blur-xs' onClick={() => setMobileOpen(false)} />
          <div className='relative h-full w-72 max-w-[85vw] border-r border-white/20 bg-[#101111]'>
            <button
              type='button'
              aria-label='Close navigation'
              onClick={() => setMobileOpen(false)}
              className='absolute right-3 top-4 border border-white/20 p-1.5 text-[#F5F3EB] hover:border-[#FFD500] hover:text-[#FFD500]'
            >
              <X className='size-5' />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className='lg:pl-64'>
        <header className='sticky top-0 z-20 border-b border-white/15 bg-[#101111]/95 backdrop-blur-md'>
          {pendingHref && (
            <div className='absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-white/10'>
              <div className='h-full w-1/3 bg-[#FFD500] animate-nav-progress' />
            </div>
          )}
          <div className='mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8'>
            <div className='flex items-center gap-3'>
              <button
                type='button'
                aria-label='Open navigation'
                onClick={() => setMobileOpen(true)}
                className='border border-white/20 p-2 text-[#F5F3EB] hover:border-[#FFD500] lg:hidden'
              >
                <Menu className='size-5' />
              </button>
              <div>
                <h1 className='text-lg font-bold tracking-tight text-[#F5F3EB] sm:text-xl'>{title}</h1>
                {subtitle && <p className='text-xs text-[#A5A5A5] sm:text-sm'>{subtitle}</p>}
              </div>
            </div>

            <div className='relative flex items-center gap-2 sm:gap-3'>
              <ThemeToggle />
              <button
                type='button'
                onClick={() => setNotifOpen((v) => !v)}
                className='relative border border-white/20 bg-[#161718] p-2 text-[#F5F3EB] transition-colors hover:border-[#FFD500] cursor-pointer'
                aria-label='Notifications'
              >
                <Bell className='size-4' />
                {unreadCount > 0 && (
                  <span className='ox-preserve-dark ox-preserve-light absolute -right-1 -top-1 flex size-4 items-center justify-center bg-[#F52E9C] text-[10px] font-bold text-[#101111]'>
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className='absolute right-0 top-12 z-40 w-80 border border-white/20 bg-[#161718] p-3 shadow-[6px_6px_0_rgba(0,60,255,0.4)]'>
                  <div className='mb-2 flex items-center justify-between px-1'>
                    <span className='text-xs font-bold uppercase tracking-wider text-[#F5F3EB]'>Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type='button'
                        onClick={markAllRead}
                        className='text-xs font-semibold text-[#FFD500] hover:underline cursor-pointer'
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className='max-h-64 space-y-2 overflow-y-auto'>
                    {notifications.length === 0 ? (
                      <p className='py-4 text-center text-xs text-[#A5A5A5]'>No unread notifications.</p>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.link || '#'}
                          onClick={() => void markOneRead(n.id)}
                          className={cn(
                            'block border border-[var(--border-subtle)] p-2.5 text-xs transition-colors hover:border-[#FFD500] hover:bg-[#1D1F20]',
                            !n.isRead && 'border-l-2 border-l-[#003CFF] bg-[#003CFF]/10'
                          )}
                        >
                          <p className='font-semibold text-[#F5F3EB]'>{n.title}</p>
                          <p className='mt-0.5 text-[#A5A5A5]'>{n.message}</p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}

              <Link
                href='/'
                className='hidden items-center gap-1.5 border border-white/20 bg-[#161718] px-3 py-1.5 text-xs font-semibold text-[#F5F3EB] transition-colors hover:border-[#FFD500] hover:text-[#FFD500] sm:inline-flex'
              >
                <Building2 className='size-3.5 text-[#FFD500]' />
                Home
              </Link>
            </div>
          </div>
        </header>

        <main key={pathname} className='animate-page-enter mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8'>
          {children}
        </main>
      </div>
    </div>
  );
}

export function PersistentDashboardLayout({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const routeDefault = ROUTE_META[pathname] ?? {
    title: pathname.includes('/edit') ? 'Edit Job Opening' : `${role} Workspace`,
    subtitle: pathname.includes('/edit') ? 'Update role details and skill requirements.' : '',
  };

  const [headerOverride, setHeaderOverride] = useState<{ path: string; title: string; subtitle?: string } | null>(null);

  const setHeader = useCallback(
    (title: string, subtitle?: string) => {
      setHeaderOverride({ path: pathname, title, subtitle });
    },
    [pathname]
  );

  const ctxValue = useMemo(() => ({ setHeader }), [setHeader]);
  const activeHeader =
    headerOverride && headerOverride.path === pathname
      ? { title: headerOverride.title, subtitle: headerOverride.subtitle }
      : routeDefault;

  return (
    <DashboardLayoutContext.Provider value={ctxValue}>
      <DashboardFrame role={role} title={activeHeader.title} subtitle={activeHeader.subtitle}>
        {children}
      </DashboardFrame>
    </DashboardLayoutContext.Provider>
  );
}

export function DashboardShell({
  role,
  title,
  subtitle,
  children,
}: {
  role: Role;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const layoutCtx = useContext(DashboardLayoutContext);

  useEffect(() => {
    if (layoutCtx) {
      layoutCtx.setHeader(title, subtitle);
    }
  }, [layoutCtx, title, subtitle]);

  if (layoutCtx) {
    return <>{children}</>;
  }

  return (
    <DashboardFrame role={role} title={title} subtitle={subtitle}>
      {children}
    </DashboardFrame>
  );
}
