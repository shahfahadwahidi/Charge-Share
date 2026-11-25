import { Link } from 'react-router-dom';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useDocumentTitle } from '@/hooks/use-document-title';

function AuthPlaceholder({ mode }: { mode: 'login' | 'signup' }) {
  const login = mode === 'login';
  useDocumentTitle(login ? 'Sign in' : 'Create account');
  return (
    <div className="cs-rise">
      <Badge variant="outline" className="mb-6"><LockKeyhole />Accounts coming soon</Badge>
      <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight" data-testid="text-page-title">{login ? 'Welcome back' : 'Join your neighborhood grid'}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
        {login
          ? "Sign-in isn't switched on yet. This is how it will look once accounts are live."
          : "Account creation isn't switched on yet. Drivers and owners will share one account and switch views anytime."}
      </p>
      <fieldset disabled aria-describedby="auth-note" className="mt-8 grid gap-4">
        {!login && (
          <label className="grid gap-1.5 text-sm"><span className="text-muted-foreground">Full name</span><Input placeholder="Unavailable in preview" data-testid="input-name" /></label>
        )}
        <label className="grid gap-1.5 text-sm"><span className="text-muted-foreground">Email</span><Input type="email" placeholder="Unavailable in preview" data-testid="input-email" /></label>
        <label className="grid gap-1.5 text-sm"><span className="text-muted-foreground">Password</span><Input type="password" placeholder="Unavailable in preview" data-testid="input-password" /></label>
        <Button className="mt-2 w-full" size="lg" data-testid="button-submit-auth">{login ? 'Sign in' : 'Create account'}</Button>
      </fieldset>
      <p id="auth-note" className="mt-3 text-[13px] text-muted-foreground">Fields are disabled — nothing is collected or sent.</p>
      <div className="mt-8 flex flex-col gap-3 border-t border-border pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
        <span className="text-muted-foreground">{login ? 'New to ChargeShare?' : 'Already have an account?'}</span>
        <Link to={login ? '/signup' : '/login'} className="rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="link-auth-switch">
          {login ? 'Create an account' : 'Sign in'}
        </Link>
      </div>
      <Button asChild variant="ghost" className="-ml-3 mt-6">
        <Link to="/explore" data-testid="link-continue-preview">Continue to the app preview <ArrowRight /></Link>
      </Button>
    </div>
  );
}

export const LoginPage = () => <AuthPlaceholder mode="login" />;
export const SignupPage = () => <AuthPlaceholder mode="signup" />;
