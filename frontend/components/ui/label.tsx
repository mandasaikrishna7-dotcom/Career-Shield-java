import * as React from 'react';
import { cn } from '@frontend/lib/utils';

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]', className)}
      {...props}
    />
  );
}
