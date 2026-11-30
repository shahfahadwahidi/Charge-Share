/**
 * useAiSearch — converts a natural-language query into ChargeShare filters
 * using Gemini. Returns structured filter values + a human-readable interpretation.
 */
import { useState, useCallback } from 'react';
import { askGeminiJson, isGeminiConfigured } from '@/lib/gemini';
import type { ChargerFilters } from '@/services/dataService';

export interface AiSearchFilters extends ChargerFilters {
  locationKeyword?: string;
}

export interface AiSearchResult {
  filters: AiSearchFilters;
  interpretation: string;
}

export interface UseAiSearchReturn {
  search: (query: string) => Promise<void>;
  result: AiSearchResult | null;
  loading: boolean;
  error: string | null;
  clear: () => void;
  supported: boolean;
}

const SYSTEM_PROMPT = `You are a filter extractor for ChargeShare — a peer-to-peer EV charging marketplace in Peshawar, Pakistan.
The user describes what charger they want in natural language. Extract structured filters.

Connector types available: "Type 2", "CCS2", "CHAdeMO"
Pricing modes: "fixed", "negotiable"

Respond ONLY with a valid JSON object (no markdown, no explanation) with these optional fields:
{
  "connectorType": "Type 2" | "CCS2" | "CHAdeMO" | null,
  "pricingMode": "fixed" | "negotiable" | null,
  "availableOnly": true | false,
  "maxPricePerKwh": number | null,
  "minPowerKw": number | null,
  "locationKeyword": "string describing neighborhood/area" | null,
  "interpretation": "One sentence describing what you understood (in plain English)"
}

Only set a field if the user clearly implied it. Default availableOnly to false unless user says "available" or "now".`;

export function useAiSearch(): UseAiSearchReturn {
  const [result, setResult] = useState<AiSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);

    const response = await askGeminiJson<{
      connectorType?: string | null;
      pricingMode?: string | null;
      availableOnly?: boolean;
      maxPricePerKwh?: number | null;
      minPowerKw?: number | null;
      locationKeyword?: string | null;
      interpretation?: string;
    }>(`${SYSTEM_PROMPT}\n\nUser query: "${query}"`);

    setLoading(false);

    if (!response) {
      setError('AI search is unavailable right now. Use the manual filters below.');
      return;
    }

    const filters: AiSearchFilters = {};
    if (response.connectorType) filters.connectorType = response.connectorType;
    if (response.pricingMode === 'fixed' || response.pricingMode === 'negotiable') {
      filters.pricingMode = response.pricingMode;
    }
    if (response.availableOnly) filters.availableOnly = true;
    if (typeof response.maxPricePerKwh === 'number') filters.maxPricePerKwh = response.maxPricePerKwh;
    if (typeof response.minPowerKw === 'number') filters.minPowerKw = response.minPowerKw;
    if (response.locationKeyword) filters.locationKeyword = response.locationKeyword;

    setResult({
      filters,
      interpretation: response.interpretation ?? 'Filters applied from your query.',
    });
  }, []);

  const clear = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return { search, result, loading, error, clear, supported: isGeminiConfigured };
}
