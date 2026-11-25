import { PlugZap } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';

export default function OwnerChargersPage() {
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Owner · Chargers" title="Chargers" description="List your home charger and decide when neighbors can use it." docTitle="My chargers" />
      <EmptyState
        testId="empty-owner-chargers"
        icon={PlugZap}
        title="No chargers listed"
        body="Charger listings aren't available yet. You'll add connector type, power and availability windows here."
        upcoming={["Add a charger with connector and power","Weekly availability windows","Pause or remove a listing"]}
      />
    </div>
  );
}
