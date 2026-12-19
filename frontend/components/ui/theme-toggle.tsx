'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@frontend/lib/utils';

type ThemeMode = 'dark' | 'light';

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('cs-theme');
    const initial: ThemeMode = saved === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = initial;
    setTheme(initial);
    setMounted(true);
  }, []);

  function toggleTheme() {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('cs-theme', next);
    setTheme(next);
    window.dispatchEvent(new CustomEvent('cs-theme-change', { detail: next }));
  }

  return (
    <button
      type='button'
      onClick={toggleTheme}
      aria-label={mounted && theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
      title={mounted && theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[#FFD500] cursor-pointer',
        className
      )}
    >
      {mounted && theme === 'light' ? (
        <>
          <Moon className='size-3.5 text-[#003CFF]' />
          <span className='hidden sm:inline'>Dark</span>
        </>
      ) : (
        <>
          <Sun className='size-3.5 text-[#FFD500]' />
          <span className='hidden sm:inline'>Light</span>
        </>
      )}
    </button>
  );
}
