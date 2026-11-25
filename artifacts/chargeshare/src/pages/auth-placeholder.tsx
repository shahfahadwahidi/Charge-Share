import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LoaderCircle, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types/database';
import { VIEW_HOME } from '@/lib/navigation';

function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const login = mode === 'login';
  useDocumentTitle(login ? 'Sign in' : 'Create account');
  const navigate = useNavigate();
  const { setProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('driver');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!login && fullName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Your password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      if (login) {
        const profile = await dataService.auth.signIn({ email: email.trim(), password });
        setProfile(profile);
        navigate(VIEW_HOME[profile.role], { replace: true });
      } else {
        const result = await dataService.auth.signUp({ email: email.trim(), password, fullName: fullName.trim(), role });
        if (result.needsEmailConfirmation) {
          setNotice('Check your inbox to confirm your email. You can sign in once it is verified.');
        } else if (result.profile) {
          setProfile(result.profile);
          navigate(VIEW_HOME[result.profile.role], { replace: true });
        } else {
          setNotice('Your account is ready. Sign in to continue.');
        }
      }
    } catch (reason) {
      setError(isDataServiceError(reason) ? reason.message : 'We could not complete that request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="cs-rise">
      <Badge variant="outline" className="mb-6"><LockKeyhole />{login ? 'Your neighborhood, connected' : 'One account. Two ways to share.'}</Badge>
      <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight" data-testid="text-page-title">{login ? 'Welcome back' : 'Join your neighborhood grid'}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
        {login ? 'Sign in to find a charge or manage your shared charger.' : 'Find a nearby charge, or let your home charger earn while it rests.'}
      </p>
      <form onSubmit={submit} className="mt-8 grid gap-4" data-testid={`form-${mode}`}>
        {!login && (
          <label className="grid gap-1.5 text-sm"><span className="text-muted-foreground">Full name</span><Input autoComplete="name" required minLength={2} maxLength={80} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" data-testid="input-name" /></label>
        )}
        <label className="grid gap-1.5 text-sm"><span className="text-muted-foreground">Email</span><Input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" data-testid="input-email" /></label>
        <label className="grid gap-1.5 text-sm"><span className="text-muted-foreground">Password</span><Input type="password" autoComplete={login ? 'current-password' : 'new-password'} minLength={6} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" data-testid="input-password" /></label>
        {!login && (
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm text-muted-foreground">I’m here as a</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['driver', 'owner'] as const).map((option) => (
                <button key={option} type="button" onClick={() => setRole(option)} aria-pressed={role === option} data-testid={`button-role-${option}`} className={`rounded-md border px-3 py-2.5 text-sm font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${role === option ? 'border-primary/60 bg-accent text-accent-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}>
                  {option === 'driver' ? 'Driver · find a charge' : 'Owner · share a charger'}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" data-testid="text-auth-error">{error}</p>}
        {notice && <p role="status" className="rounded-md border border-primary/25 bg-accent px-3 py-2.5 text-sm text-accent-foreground" data-testid="text-auth-notice">{notice}</p>}
        <Button className="mt-2 w-full" size="lg" type="submit" disabled={submitting} data-testid="button-submit-auth">
          {submitting && <LoaderCircle className="animate-spin" />}
          {login ? 'Sign in' : 'Create account'}
        </Button>
      </form>
      <div className="mt-8 flex flex-col gap-3 border-t border-border pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
        <span className="text-muted-foreground">{login ? 'New to ChargeShare?' : 'Already have an account?'}</span>
        <Link to={login ? '/signup' : '/login'} className="rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="link-auth-switch">
          {login ? 'Create an account' : 'Sign in'}
        </Link>
      </div>
    </div>
  );
}

export const LoginPage = () => <AuthForm mode="login" />;
export const SignupPage = () => <AuthForm mode="signup" />;
