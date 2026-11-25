import type { ReactNode } from 'react';
import { useDocumentTitle } from '@/hooks/use-document-title';

export function PageHeader({ eyebrow, title, description, actions, docTitle }: { eyebrow: string; title: string; description: string; actions?: ReactNode; docTitle?: string }) {
  useDocumentTitle(docTitle ?? title);
  return (
    <header className="cs-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
        <h1 className="mt-2 font-display text-[28px] font-semibold leading-[1.1] tracking-tight sm:text-[34px]" data-testid="text-page-title">{title}</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
