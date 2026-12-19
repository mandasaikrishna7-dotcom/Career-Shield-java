import * as React from 'react';
import { cn } from '@frontend/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-none border border-white/20 bg-[#101111] px-3.5 py-2 text-sm text-[#F5F3EB] placeholder:text-[#A5A5A5]/60 focus:border-[#FFD500] focus:outline-none focus:ring-1 focus:ring-[#FFD500] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[96px] w-full rounded-none border border-white/20 bg-[#101111] px-3.5 py-2.5 text-sm text-[#F5F3EB] placeholder:text-[#A5A5A5]/60 focus:border-[#FFD500] focus:outline-none focus:ring-1 focus:ring-[#FFD500] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';
