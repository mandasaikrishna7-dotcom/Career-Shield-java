import * as React from 'react';
import { cn } from '@frontend/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'blue' | 'purple' | 'green' | 'amber' | 'red' | 'outline';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles = {
    default: 'bg-[#1D1F20] text-[#F5F3EB] border-white/15',
    blue: 'bg-[#003CFF]/20 text-[#9DB4FF] border-[#003CFF]',
    purple: 'bg-[#F52E9C]/20 text-[#FF8ACA] border-[#F52E9C]',
    green: 'bg-[#00C875]/15 text-[#00C875] border-[#00C875]/60',
    amber: 'bg-[#FFD500] text-[#101111] border-[#FFD500]',
    red: 'bg-[#F52E9C]/15 text-[#F52E9C] border-[#F52E9C]/60',
    outline: 'bg-transparent text-[#F5F3EB] border-white/25',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-none border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase',
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
