import { CalendarClock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';

export default function BookingsPage() {
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Driver · Bookings" title="Bookings" description="Reserved time on a neighbor's charger, from request to plug-in." docTitle="Bookings" />
      <EmptyState
        testId="empty-bookings"
        icon={CalendarClock}
        title="No bookings yet"
        body="When you reserve a charger, the session will appear here with its time window, address and agreed price."
        upcoming={["Upcoming sessions with arrival details","Pending requests awaiting an owner","Reschedule or cancel a booking"]}
        action={<Button asChild variant="outline" size="sm"><Link to="/explore" data-testid="link-empty-explore">Go to Explore</Link></Button>}
      />
    </div>
  );
}
