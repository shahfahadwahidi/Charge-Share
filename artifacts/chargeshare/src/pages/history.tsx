import { History } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';

export default function HistoryPage() {
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Driver · History" title="Charging history" description="A record of every session — energy delivered, duration and cost." docTitle="History" />
      <EmptyState
        testId="empty-history"
        icon={History}
        title="Nothing charged yet"
        body="Completed sessions will collect here as a simple, searchable log."
        upcoming={["Session log with kWh and duration","Receipts per session","Totals by month"]}
      />
    </div>
  );
}
