import { useId } from 'react';
import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  // Unique per instance: a shared id would point at the copy inside a hidden layout and render blank.
  const gradientId = `cs-g-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8', className)} aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0E9F77" />
          <stop offset="1" stopColor="#2EDBA6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
      <path d="M17.6 6.5 10 17.4h5.4l-1.1 8.1 7.7-10.9h-5.4z" fill="#0F1111" />
    </svg>
  );
}

export function Wordmark({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark className="h-7 w-7 shrink-0" />
      {!collapsed && <span className="font-display text-[17px] font-semibold tracking-tight">ChargeShare</span>}
    </span>
  );
}
