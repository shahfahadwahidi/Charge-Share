import { Link } from 'react-router-dom';
import { UserRound, LogIn } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ViewSwitch } from '@/components/view-switch';

export default function ProfilePage() {
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Account" title="Profile" description="Your details, vehicle and charger preferences — once accounts exist." />
      <Card className="cs-rise flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="font-display text-base font-semibold">View</h2>
          <p className="mt-1 text-sm text-muted-foreground">Switch between driving and sharing. This changes navigation only.</p>
        </div>
        <ViewSwitch className="w-full sm:w-56" />
      </Card>
      <EmptyState
        testId="empty-profile"
        icon={UserRound}
        title="You're browsing as a guest"
        body="There's no account in this preview, so there's nothing to show or edit yet."
        upcoming={['Name, photo and contact details', 'Vehicle and connector type', 'Payment and payout methods']}
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm"><Link to="/login" data-testid="link-profile-login"><LogIn />Sign in</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/signup" data-testid="link-profile-signup">Create account</Link></Button>
          </div>
        }
      />
    </div>
  );
}
