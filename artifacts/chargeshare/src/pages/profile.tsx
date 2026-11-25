import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ViewSwitch } from '@/components/view-switch';
import { useAuth } from '@/context/AuthContext';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';

export default function ProfilePage() {
  const { profile, setProfile } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    setSigningOut(true);
    setError('');
    try {
      await dataService.auth.signOut();
      setProfile(null);
      navigate('/login', { replace: true });
    } catch (reason) {
      setError(isDataServiceError(reason) ? reason.message : 'Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  if (!profile) return null;
  const displayName = profile.full_name?.trim() || 'ChargeShare member';
  return <div className="grid gap-7">
    <PageHeader eyebrow="Account" title="Your profile" description="Your account details and how you use ChargeShare." docTitle="Profile" />
    <Card className="cs-rise overflow-hidden">
      <div className="flex items-center gap-4 border-b border-border p-5 sm:p-7">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary"><UserRound className="h-6 w-6" /></div>
        <div className="min-w-0"><h2 className="truncate font-display text-xl font-semibold" data-testid="text-profile-name">{displayName}</h2><p className="mt-1 text-sm text-muted-foreground">Member since {new Date(profile.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p></div>
      </div>
      <div className="grid gap-0 sm:grid-cols-2">
        <div className="flex items-center gap-3 border-b border-border p-5 sm:border-r sm:p-6">
          <Mail className="h-4 w-4 text-primary" /><div><p className="text-xs text-muted-foreground">Email address</p><p className="mt-1 break-all text-sm" data-testid="text-profile-email">{profile.email || 'Not provided'}</p></div>
        </div>
        <div className="flex items-center gap-3 border-b border-border p-5 sm:p-6">
          <ShieldCheck className="h-4 w-4 text-primary" /><div><p className="text-xs text-muted-foreground">Current role</p><p className="mt-1 text-sm capitalize" data-testid="text-profile-role">{profile.role}</p></div>
        </div>
      </div>
    </Card>
    <Card className="cs-rise flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div><h2 className="font-display text-base font-semibold">Your view</h2><p className="mt-1 text-sm text-muted-foreground">Switching views updates your saved account role and takes you to that workspace.</p></div>
      <ViewSwitch className="w-full sm:w-56" />
    </Card>
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div><h2 className="font-display text-base font-semibold">Sign out</h2><p className="mt-1 text-sm text-muted-foreground">End this session on this device.</p></div>
      <Button variant="outline" onClick={() => void signOut()} disabled={signingOut} data-testid="button-sign-out"><LogOut />{signingOut ? 'Signing out…' : 'Sign out'}</Button>
    </section>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive" data-testid="text-signout-error">{error}</p>}
  </div>;
}
