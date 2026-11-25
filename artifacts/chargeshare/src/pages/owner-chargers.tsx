import { useEffect, useState } from 'react';
import { LoaderCircle, MapPin, Pencil, PlugZap, Plus, RefreshCw, Trash2, Zap } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { OwnerChargerForm } from '@/components/owner-charger-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/context/AuthContext';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Charger } from '@/types/database';

function ChargerSkeleton({ index }: { index: number }) {
  return (
    <div className="min-h-64 animate-pulse rounded-xl border border-border bg-[#1B1E1E] p-5" aria-hidden="true" data-testid={`skeleton-owner-charger-${index}`}>
      <div className="h-3 w-24 rounded bg-muted" />
      <div className="mt-5 h-6 w-3/4 rounded bg-muted" />
      <div className="mt-3 h-4 w-2/3 rounded bg-muted" />
      <div className="mt-7 h-16 rounded bg-muted/70" />
      <div className="mt-5 flex gap-2"><div className="h-8 flex-1 rounded bg-muted" /><div className="h-8 flex-1 rounded bg-muted" /></div>
    </div>
  );
}

function OwnerChargerCard({
  charger,
  onEdit,
  onDelete,
}: {
  charger: Charger;
  onEdit: (charger: Charger) => void;
  onDelete: (charger: Charger) => void;
}) {
  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-[#303535] bg-[#1B1E1E] p-5 transition-colors hover:border-primary/30" data-testid={`card-owner-charger-${charger.id}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary">Your charger</span>
        <Badge variant="secondary" className={charger.availability ? 'shrink-0 border border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : 'shrink-0 text-muted-foreground'} data-testid={`badge-owner-availability-${charger.id}`}>
          {charger.availability ? 'Available' : 'Unavailable'}
        </Badge>
      </div>
      <h2 className="mt-4 break-words font-display text-lg font-semibold leading-snug" data-testid={`text-owner-charger-name-${charger.id}`}>{charger.name}</h2>
      <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground" data-testid={`text-owner-charger-location-${charger.id}`}>
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>{charger.location}</span>
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-border/80 bg-background/50 p-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Power</dt>
          <dd className="mt-1 flex items-center gap-1.5 font-medium"><Zap className="h-3.5 w-3.5 text-primary" />{charger.power_kw} kW</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Connector</dt>
          <dd className="mt-1 flex items-center gap-1.5 font-medium"><PlugZap className="h-3.5 w-3.5 text-muted-foreground" />{charger.connector_type}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Listed price</dt>
          <dd className="mt-1 font-mono font-semibold">Rs. {charger.price_per_kwh}<span className="font-sans text-xs font-normal text-muted-foreground"> / kWh</span></dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Pricing mode</dt>
          <dd className="mt-1">{charger.pricing_mode === 'negotiable' ? 'Negotiable' : 'Fixed'}</dd>
        </div>
        {charger.min_price != null && (
          <div className="col-span-2 border-t border-border/70 pt-2">
            <dt className="text-xs text-muted-foreground">Minimum accepted price</dt>
            <dd className="mt-1 font-mono text-sm">Rs. {charger.min_price} / kWh</dd>
          </div>
        )}
      </dl>

      <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
        <Button variant="outline" size="sm" onClick={() => onEdit(charger)} data-testid={`button-edit-owner-charger-${charger.id}`}>
          <Pencil />Edit
        </Button>
        <Button variant="outline" size="sm" className="border-destructive/30 text-destructive hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive" onClick={() => onDelete(charger)} data-testid={`button-delete-owner-charger-${charger.id}`}>
          <Trash2 />Delete
        </Button>
      </div>
    </article>
  );
}

export default function OwnerChargersPage() {
  const { profile } = useAuth();
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCharger, setEditingCharger] = useState<Charger | null>(null);
  const [chargerToDelete, setChargerToDelete] = useState<Charger | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    setChargers([]);
    setLoading(true);
    setError('');
    dataService.chargers.listMine()
      .then((result) => { if (active) setChargers(result); })
      .catch((reason: unknown) => {
        if (active) setError(isDataServiceError(reason) ? reason.message : 'Could not load your chargers. Check your connection and try again.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [profile?.id, reload]);

  function openCreateForm() {
    setEditingCharger(null);
    setFormOpen(true);
    setNotice('');
  }

  function openEditForm(charger: Charger) {
    setEditingCharger(charger);
    setFormOpen(true);
    setNotice('');
  }

  function handleSaved(charger: Charger, editing: boolean) {
    setChargers((current) => {
      if (editing) return current.map((item) => item.id === charger.id ? charger : item);
      return [...current, charger].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
    });
    setFormOpen(false);
    setEditingCharger(null);
    setNotice(editing ? 'Charger changes saved.' : 'Charger added to your listings.');
  }

  async function handleDelete() {
    if (!chargerToDelete) return;
    const target = chargerToDelete;
    setDeleting(true);
    setDeleteError('');
    setNotice('');
    try {
      await dataService.chargers.remove(target.id);
      setChargers((current) => current.filter((charger) => charger.id !== target.id));
      setChargerToDelete(null);
      setNotice(`${target.name} was deleted.`);
    } catch (reason) {
      setDeleteError(isDataServiceError(reason) ? reason.message : 'Could not delete this charger. Check your connection and try again.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Owner · Chargers"
        title="Your chargers"
        description="Add a charger, keep its details current, and control when neighbors can use it."
        docTitle="My chargers"
        actions={
          <>
            <Button variant="outline" onClick={() => setReload((value) => value + 1)} disabled={loading} data-testid="button-refresh-owner-chargers">
              <RefreshCw className={loading ? 'animate-spin' : ''} />Refresh
            </Button>
            <Button onClick={openCreateForm} data-testid="button-add-owner-charger"><Plus />Add charger</Button>
          </>
        }
      />

      {notice && <div role="status" className="rounded-lg border border-primary/25 bg-primary/10 px-4 py-3 text-sm text-primary" data-testid="status-owner-charger">{notice}</div>}
      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="error-owner-chargers">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" onClick={() => setReload((value) => value + 1)} data-testid="button-retry-owner-chargers"><RefreshCw />Try again</Button>
        </div>
      )}

      {loading ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading your chargers">
          {[0, 1, 2].map((index) => <ChargerSkeleton key={index} index={index} />)}
        </section>
      ) : !error && chargers.length > 0 ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Your charger listings" data-testid="grid-owner-chargers">
          {chargers.map((charger) => (
            <OwnerChargerCard
              key={charger.id}
              charger={charger}
              onEdit={openEditForm}
              onDelete={(target) => { setDeleteError(''); setChargerToDelete(target); setNotice(''); }}
            />
          ))}
        </section>
      ) : !error && (
        <section className="rounded-xl border border-dashed border-border bg-card/60 px-5 py-12 text-center" data-testid="empty-owner-chargers">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary"><PlugZap className="h-5 w-5" /></div>
          <h2 className="mt-4 font-display text-lg font-semibold">No chargers listed yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">Add your charger’s location, connector, power, and price to make it visible to nearby drivers.</p>
          <Button className="mt-5" onClick={openCreateForm} data-testid="button-add-first-owner-charger"><Plus />Add your first charger</Button>
        </section>
      )}

      <OwnerChargerForm
        open={formOpen}
        charger={editingCharger}
        onOpenChange={setFormOpen}
        onSaved={handleSaved}
      />

      <AlertDialog
        open={Boolean(chargerToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setChargerToDelete(null);
            setDeleteError('');
          }
        }}
      >
        <AlertDialogContent data-testid="dialog-delete-owner-charger">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this charger?</AlertDialogTitle>
            <AlertDialogDescription>
              {chargerToDelete
                ? `“${chargerToDelete.name}” and its associated bookings, offers, charging sessions, and transactions will be permanently removed. This cannot be undone.`
                : 'This charger and its related records will be permanently removed.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" data-testid="error-delete-owner-charger">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} data-testid="button-cancel-delete-owner-charger">Keep charger</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => { event.preventDefault(); void handleDelete(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-owner-charger"
            >
              {deleting ? <><LoaderCircle className="animate-spin" />Deleting…</> : 'Delete permanently'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
