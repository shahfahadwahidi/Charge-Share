import { Wallet } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';

export default function OwnerEarningsPage() {
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Owner · Earnings" title="Earnings" description="What your charger has earned while it would otherwise sit idle." docTitle="Earnings" />
      <EmptyState
        testId="empty-owner-earnings"
        icon={Wallet}
        title="No earnings yet"
        body="Payout tracking isn't connected. Completed sessions will roll up into payouts here."
        upcoming={["Earnings per session","Payout schedule and status","Statements for your records"]}
      />
    </div>
  );
}
