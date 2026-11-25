import { LayoutGrid } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';

export default function OwnerDashboardPage() {
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Owner · Overview" title="Your charger, shared" description="One place to see how your home charger is being used by neighbors." docTitle="Owner dashboard" />
      <EmptyState
        testId="empty-owner-dashboard"
        icon={LayoutGrid}
        title="No sharing activity yet"
        body="Once you list a charger, today's sessions, open offers and recent payouts will be summarized here."
        upcoming={["Today's sessions at a glance","Open offers needing a reply","Recent payouts"]}
        action={<Button asChild size="sm"><Link to="/owner/chargers" data-testid="link-empty-chargers">View chargers</Link></Button>}
      />
    </div>
  );
}
