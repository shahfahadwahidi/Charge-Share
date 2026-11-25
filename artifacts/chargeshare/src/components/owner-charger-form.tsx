import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { LoaderCircle, MapPinned } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { dataService, type NewCharger } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Charger, PricingMode } from '@/types/database';

const LOCATION_PRESETS = {
  hayatabad: { label: 'Hayatabad', location: 'Hayatabad Phase 4, Peshawar', latitude: '33.979', longitude: '71.437' },
  universityTown: { label: 'University Town', location: 'University Town, Peshawar', latitude: '34.0006', longitude: '71.4869' },
  saddar: { label: 'Saddar', location: 'Saddar, Peshawar Cantt', latitude: '34.0039', longitude: '71.5445' },
  dha: { label: 'DHA Peshawar', location: 'DHA Peshawar, Nasir Bagh Road', latitude: '34.0312', longitude: '71.4421' },
  ringRoad: { label: 'Ring Road', location: 'Ring Road near Kohat Road, Peshawar', latitude: '33.9767', longitude: '71.5512' },
} as const;

type PresetId = keyof typeof LOCATION_PRESETS | 'custom';
type FormValues = {
  name: string;
  location: string;
  latitude: string;
  longitude: string;
  power_kw: string;
  connector_type: string;
  price_per_kwh: string;
  min_price: string;
  pricing_mode: PricingMode;
  availability: boolean;
};
type FieldErrors = Partial<Record<keyof FormValues, string>>;

function blankValues(): FormValues {
  return {
    name: '',
    location: '',
    latitude: '',
    longitude: '',
    power_kw: '',
    connector_type: '',
    price_per_kwh: '',
    min_price: '',
    pricing_mode: 'fixed',
    availability: true,
  };
}

function valuesFromCharger(charger: Charger | null): FormValues {
  if (!charger) return blankValues();
  return {
    name: charger.name,
    location: charger.location,
    latitude: String(charger.latitude),
    longitude: String(charger.longitude),
    power_kw: String(charger.power_kw),
    connector_type: charger.connector_type,
    price_per_kwh: String(charger.price_per_kwh),
    min_price: charger.min_price == null ? '' : String(charger.min_price),
    pricing_mode: charger.pricing_mode,
    availability: charger.availability,
  };
}

function FormField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="text-xs text-destructive" data-testid={`error-${id}`}>{error}</p>}
    </div>
  );
}

export function OwnerChargerForm({
  open,
  charger,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  charger: Charger | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (charger: Charger, editing: boolean) => void;
}) {
  const [values, setValues] = useState<FormValues>(() => valuesFromCharger(charger));
  const [preset, setPreset] = useState<PresetId>('custom');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const editing = charger !== null;

  useEffect(() => {
    if (!open) return;
    setValues(valuesFromCharger(charger));
    setPreset('custom');
    setErrors({});
    setFormError('');
  }, [open, charger]);

  function updateField<Key extends keyof FormValues>(key: Key, value: FormValues[Key]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setFormError('');
    if (key === 'location' || key === 'latitude' || key === 'longitude') setPreset('custom');
  }

  function applyPreset(value: string) {
    if (value === 'custom') {
      setPreset('custom');
      return;
    }
    const selected = LOCATION_PRESETS[value as keyof typeof LOCATION_PRESETS];
    if (!selected) return;
    setPreset(value as PresetId);
    setValues((current) => ({
      ...current,
      location: selected.location,
      latitude: selected.latitude,
      longitude: selected.longitude,
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.location;
      delete next.latitude;
      delete next.longitude;
      return next;
    });
  }

  function validate(): { input: NewCharger | null; fieldErrors: FieldErrors } {
    const fieldErrors: FieldErrors = {};
    const latitude = values.latitude.trim() === '' ? Number.NaN : Number(values.latitude);
    const longitude = values.longitude.trim() === '' ? Number.NaN : Number(values.longitude);
    const power = values.power_kw.trim() === '' ? Number.NaN : Number(values.power_kw);
    const price = values.price_per_kwh.trim() === '' ? Number.NaN : Number(values.price_per_kwh);
    const minimumPrice = values.min_price.trim() === '' ? null : Number(values.min_price);

    if (!values.name.trim()) fieldErrors.name = 'Enter a name for this charger.';
    if (!values.location.trim()) fieldErrors.location = 'Enter an address or choose a Peshawar area.';
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) fieldErrors.latitude = 'Enter a latitude between -90 and 90.';
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) fieldErrors.longitude = 'Enter a longitude between -180 and 180.';
    if (!Number.isFinite(power) || power <= 0) fieldErrors.power_kw = 'Power must be greater than 0 kW.';
    if (!values.connector_type.trim()) fieldErrors.connector_type = 'Enter a connector type.';
    if (!Number.isFinite(price) || price <= 0) fieldErrors.price_per_kwh = 'Listed price must be greater than zero.';
    if (minimumPrice !== null) {
      if (!Number.isFinite(minimumPrice) || minimumPrice <= 0) {
        fieldErrors.min_price = 'Minimum price must be greater than zero.';
      } else if (Number.isFinite(price) && minimumPrice > price) {
        fieldErrors.min_price = 'Minimum price cannot be higher than the listed price.';
      }
    }

    if (Object.keys(fieldErrors).length > 0) return { input: null, fieldErrors };
    return {
      input: {
        name: values.name.trim(),
        location: values.location.trim(),
        latitude,
        longitude,
        power_kw: power,
        connector_type: values.connector_type.trim(),
        price_per_kwh: price,
        min_price: minimumPrice,
        pricing_mode: values.pricing_mode,
        availability: values.availability,
      },
      fieldErrors,
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    const result = validate();
    setErrors(result.fieldErrors);
    if (!result.input) return;

    setSaving(true);
    try {
      const saved = charger
        ? await dataService.chargers.update(charger.id, result.input)
        : await dataService.chargers.create(result.input);
      onSaved(saved, editing);
    } catch (reason) {
      setFormError(isDataServiceError(reason) ? reason.message : 'Could not save this charger. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!saving) onOpenChange(nextOpen); }}>
      <DialogContent className="max-h-[92dvh] max-w-2xl gap-5 overflow-y-auto border-border bg-card p-5 sm:p-6" data-testid="dialog-owner-charger-form">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{editing ? 'Edit charger' : 'Add a charger'}</DialogTitle>
          <DialogDescription>
            Add the location, charging details, and price neighbors will see.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-5" noValidate data-testid="form-owner-charger">
          {formError && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" data-testid="error-save-charger">{formError}</div>}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="charger-name" label="Charger name" error={errors.name}>
              <Input
                id="charger-name"
                value={values.name}
                onChange={(event) => updateField('name', event.target.value)}
                placeholder="e.g. Hayatabad Home Charger"
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'charger-name-error' : undefined}
                data-testid="input-owner-charger-name"
              />
            </FormField>
            <FormField id="charger-connector" label="Connector type" error={errors.connector_type}>
              <Input
                id="charger-connector"
                value={values.connector_type}
                onChange={(event) => updateField('connector_type', event.target.value)}
                placeholder="Type 2, CCS2, CHAdeMO…"
                aria-invalid={Boolean(errors.connector_type)}
                aria-describedby={errors.connector_type ? 'charger-connector-error' : undefined}
                data-testid="input-owner-charger-connector"
              />
            </FormField>
          </div>

          <div className="grid gap-3 rounded-xl border border-border bg-background/60 p-4">
            <div className="flex items-center gap-2 text-sm font-medium"><MapPinned className="h-4 w-4 text-primary" />Location</div>
            <div className="grid gap-1.5">
              <label htmlFor="charger-preset" className="text-sm font-medium text-foreground">Peshawar area preset</label>
              <Select value={preset} onValueChange={applyPreset}>
                <SelectTrigger id="charger-preset" aria-label="Choose a Peshawar location preset" data-testid="select-owner-charger-preset">
                  <SelectValue placeholder="Choose an area or use a custom location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="custom">Custom location</SelectItem>
                  {Object.entries(LOCATION_PRESETS).map(([key, option]) => (
                    <SelectItem key={key} value={key}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs leading-relaxed text-muted-foreground">Selecting a preset fills the address and coordinates. You can edit them below.</p>
            </div>
            <FormField id="charger-location" label="Address or area" error={errors.location}>
              <Input
                id="charger-location"
                value={values.location}
                onChange={(event) => updateField('location', event.target.value)}
                placeholder="Street, neighborhood, or landmark"
                aria-invalid={Boolean(errors.location)}
                aria-describedby={errors.location ? 'charger-location-error' : undefined}
                data-testid="input-owner-charger-location"
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="charger-latitude" label="Latitude" error={errors.latitude}>
                <Input
                  id="charger-latitude"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="-90"
                  max="90"
                  value={values.latitude}
                  onChange={(event) => updateField('latitude', event.target.value)}
                  placeholder="34.0151"
                  aria-invalid={Boolean(errors.latitude)}
                  aria-describedby={errors.latitude ? 'charger-latitude-error' : undefined}
                  data-testid="input-owner-charger-latitude"
                />
              </FormField>
              <FormField id="charger-longitude" label="Longitude" error={errors.longitude}>
                <Input
                  id="charger-longitude"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="-180"
                  max="180"
                  value={values.longitude}
                  onChange={(event) => updateField('longitude', event.target.value)}
                  placeholder="71.5249"
                  aria-invalid={Boolean(errors.longitude)}
                  aria-describedby={errors.longitude ? 'charger-longitude-error' : undefined}
                  data-testid="input-owner-charger-longitude"
                />
              </FormField>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="charger-power" label="Power (kW)" error={errors.power_kw}>
              <Input
                id="charger-power"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={values.power_kw}
                onChange={(event) => updateField('power_kw', event.target.value)}
                placeholder="e.g. 22"
                aria-invalid={Boolean(errors.power_kw)}
                aria-describedby={errors.power_kw ? 'charger-power-error' : undefined}
                data-testid="input-owner-charger-power"
              />
            </FormField>
            <FormField id="charger-price" label="Listed price (Rs. / kWh)" error={errors.price_per_kwh}>
              <Input
                id="charger-price"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={values.price_per_kwh}
                onChange={(event) => updateField('price_per_kwh', event.target.value)}
                placeholder="e.g. 50"
                aria-invalid={Boolean(errors.price_per_kwh)}
                aria-describedby={errors.price_per_kwh ? 'charger-price-error' : undefined}
                data-testid="input-owner-charger-price"
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="charger-minimum" label="Minimum price (optional)" error={errors.min_price}>
              <Input
                id="charger-minimum"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={values.min_price}
                onChange={(event) => updateField('min_price', event.target.value)}
                placeholder="Leave blank for no minimum"
                aria-invalid={Boolean(errors.min_price)}
                aria-describedby={errors.min_price ? 'charger-minimum-error' : undefined}
                data-testid="input-owner-charger-min-price"
              />
              <p className="text-xs text-muted-foreground">If set, it must be above zero and no higher than the listed price.</p>
            </FormField>
            <div className="grid gap-1.5">
              <label htmlFor="charger-pricing-mode" className="text-sm font-medium text-foreground">Pricing mode</label>
              <Select value={values.pricing_mode} onValueChange={(value) => updateField('pricing_mode', value as PricingMode)}>
                <SelectTrigger id="charger-pricing-mode" data-testid="select-owner-charger-pricing-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed price</SelectItem>
                  <SelectItem value="negotiable">Negotiable</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-background/60 px-4 py-3">
            <div>
              <p className="text-sm font-medium">Available to drivers</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Unavailable listings stay visible but can’t be booked.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={values.availability}
              aria-label="Available to drivers"
              onClick={() => updateField('availability', !values.availability)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${values.availability ? 'bg-primary' : 'bg-muted'}`}
              data-testid="switch-owner-charger-availability"
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${values.availability ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
            </button>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving} data-testid="button-cancel-owner-charger">Cancel</Button>
            <Button type="submit" disabled={saving} data-testid="button-save-owner-charger">
              {saving ? <><LoaderCircle className="animate-spin" />Saving…</> : editing ? 'Save changes' : 'Add charger'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
