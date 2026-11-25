import { Handshake } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';

export default function OwnerNegotiationsPage() {
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Owner · Negotiations" title="Negotiations" description="Drivers propose a time and price. You accept, counter or decline." docTitle="Negotiations" />
      <EmptyState
        testId="empty-owner-negotiations"
        icon={Handshake}
        title="No offers to review"
        body="Driver requests will arrive here as threads you can respond to on your own terms."
        upcoming={["Incoming offers by charger","Counter with a time or price","Accept or decline in one step"]}
      />
    </div>
  );
}
