/**
 * AiNegotiationCoach — analyzes the booking + offer history and suggests
 * the ideal counter-offer price using Gemini.
 *
 * Shows a "Get negotiation advice" button. On click, calls Gemini with the
 * full context and displays the suggestion in a dismissible card.
 */
import { useState } from 'react';
import { Sparkles, X, LoaderCircle, Handshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { askGeminiJson, isGeminiConfigured } from '@/lib/gemini';
import type { Booking, Charger, Offer, Profile } from '@/types/database';

interface CoachSuggestion {
  suggestedAmount: number | null;
  reasoning: string;
  tip: string;
}

interface Props {
  charger: Charger;
  booking: Booking;
  offers: Offer[];
  viewer: Profile;
  driverProfile: Profile | null;
  ownerProfile: Profile | null;
}

export function AiNegotiationCoach({ charger, booking, offers, viewer, driverProfile, ownerProfile }: Props) {
  const [suggestion, setSuggestion] = useState<CoachSuggestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  if (!isGeminiConfigured || booking.status !== 'pending' || dismissed) return null;

  const viewerRole = viewer.id === booking.driver_id ? 'driver' : 'owner';
  const sortedOffers = [...offers].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const latestOffer = sortedOffers.at(-1);

  async function getAdvice() {
    setLoading(true);
    setError(null);

    const offerSummary = sortedOffers.length === 0
      ? 'No offers have been made yet.'
      : sortedOffers.map((o, i) => {
          const sender = o.sender_id === booking.driver_id
            ? (driverProfile?.full_name ?? 'Driver')
            : (ownerProfile?.full_name ?? 'Owner');
          return `Offer ${i + 1}: Rs. ${o.amount}/kWh by ${sender} (${o.status})`;
        }).join('\n');

    const prompt = `You are a smart EV charging price negotiation coach for ChargeShare, a platform in Peshawar, Pakistan. Prices are in PKR (Pakistani Rupees).

Booking context:
- Charger: ${charger.name} in ${charger.location}
- Charger listed price: Rs. ${charger.price_per_kwh}/kWh
- Minimum owner price: ${charger.min_price != null ? `Rs. ${charger.min_price}/kWh` : 'Not specified'}
- Pricing mode: ${charger.pricing_mode}
- User's role: ${viewerRole}
- Other party: ${viewerRole === 'driver' ? (ownerProfile?.full_name ?? 'Owner') : (driverProfile?.full_name ?? 'Driver')}

Offer history:
${offerSummary}

Advise the ${viewerRole} on what to do next. If the charger has a minimum price, never suggest below it.

Respond ONLY with valid JSON (no markdown):
{
  "suggestedAmount": number or null (suggested Rs/kWh to offer, null if no counter needed),
  "reasoning": "1-2 sentence explanation of your logic",
  "tip": "One short tactical tip for this negotiation"
}`;

    const result = await askGeminiJson<CoachSuggestion>(prompt);
    setLoading(false);

    if (!result) {
      setError('Could not get AI advice right now. Try again shortly.');
      return;
    }
    setSuggestion(result);
  }

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-4" data-testid="ai-negotiation-coach">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="text-sm font-medium text-foreground">AI Negotiation Coach</span>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="rounded-md p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Dismiss AI coach"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!suggestion && !loading && (
        <div className="mt-3">
          <p className="text-xs text-muted-foreground">
            {latestOffer
              ? `Latest offer: Rs. ${latestOffer.amount}/kWh. Get AI-powered advice on your next move.`
              : 'No offers yet. Ask Gemini what to offer first.'}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3 border-primary/30 text-primary hover:bg-primary/10 hover:text-primary"
            onClick={() => void getAdvice()}
            data-testid="button-ai-advice"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Get negotiation advice
          </Button>
        </div>
      )}

      {loading && (
        <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="h-4 w-4 animate-spin text-primary" />
          Gemini is analyzing the negotiation…
        </div>
      )}

      {error && !loading && (
        <div className="mt-3">
          <p className="text-xs text-destructive">{error}</p>
          <Button variant="ghost" size="sm" className="mt-2 h-7 px-2 text-xs" onClick={() => void getAdvice()}>
            Try again
          </Button>
        </div>
      )}

      {suggestion && !loading && (
        <div className="mt-3 grid gap-3">
          {suggestion.suggestedAmount != null && (
            <div className="flex items-center gap-2 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2">
              <Handshake className="h-4 w-4 shrink-0 text-primary" />
              <p className="text-sm">
                Suggested offer:{' '}
                <strong className="font-mono text-primary">Rs. {suggestion.suggestedAmount}/kWh</strong>
              </p>
            </div>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">{suggestion.reasoning}</p>
          <p className="text-xs font-medium text-foreground">
            Tip: <span className="font-normal text-muted-foreground">{suggestion.tip}</span>
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-fit px-2 text-xs text-muted-foreground"
            onClick={() => void getAdvice()}
          >
            <Sparkles className="h-3 w-3" />
            Regenerate advice
          </Button>
        </div>
      )}
    </div>
  );
}
