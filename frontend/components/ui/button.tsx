import * as React from 'react';
import { cn } from '@frontend/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', ...props }, ref) => {
    const variants = {
      default:
        'bg-[#FFD500] text-[#101111] border border-[#FFD500] hover:bg-[#ffe14d] active:translate-y-px',
      secondary:
        'bg-[#003CFF] text-white border border-[#003CFF] hover:bg-[#1a52ff] active:translate-y-px',
      outline:
        'border border-white/25 bg-[#101111] text-[#F5F3EB] hover:border-[#FFD500] hover:text-[#FFD500]',
      ghost: 'text-[#A5A5A5] hover:bg-white/5 hover:text-[#F5F3EB]',
      destructive:
        'bg-[#F52E9C] text-white border border-[#F52E9C] hover:bg-[#ff47ad]',
    };
    const sizes = {
      sm: 'h-8 px-3 text-xs rounded-none',
      md: 'h-10 px-4 text-sm rounded-none',
      lg: 'h-11 px-6 text-sm rounded-none',
    };

    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-semibold tracking-tight transition-all duration-150 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
