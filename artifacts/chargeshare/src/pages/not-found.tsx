import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useDocumentTitle } from '@/hooks/use-document-title';

export default function NotFound() {
  useDocumentTitle('Not found');
  return (
    <div className="cs-rise flex min-h-[60dvh] flex-col items-start justify-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">404</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">No route at this address</h1>
      <p className="mt-2 max-w-md text-muted-foreground">The page you followed doesn't exist in ChargeShare.</p>
      <Button asChild className="mt-6"><Link to="/explore" data-testid="link-404-home">Back to Explore</Link></Button>
    </div>
  );
}
