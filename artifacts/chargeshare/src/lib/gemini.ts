/**
 * Gemini AI client for ChargeShare.
 *
 * Reads VITE_GEMINI_API_KEY from the environment.
 * When the key is missing, `isGeminiConfigured` is false and all helpers
 * return null/empty so the UI can hide AI features gracefully.
 *
 * NOTE: For a production deployment, proxy Gemini calls through a backend
 * so the API key is never shipped to the browser.
 */
import { GoogleGenerativeAI, type GenerativeModel, type ChatSession } from '@google/generative-ai';

const apiKey = (import.meta.env.VITE_GEMINI_API_KEY ?? '').trim();

/** True when a Gemini API key is present. */
export const isGeminiConfigured: boolean = apiKey.length > 0;

let _client: GoogleGenerativeAI | null = null;

function getClient(): GoogleGenerativeAI {
  if (!_client) {
    if (!isGeminiConfigured) throw new Error('Gemini API key is not configured.');
    _client = new GoogleGenerativeAI(apiKey);
  }
  return _client;
}

/** Get a text-generation model (defaults to gemini-2.0-flash). */
export function getModel(modelName = 'gemini-2.0-flash'): GenerativeModel {
  return getClient().getGenerativeModel({ model: modelName });
}

/**
 * Send a single prompt and return the text response.
 * Returns null when Gemini is not configured or on error.
 */
export async function askGemini(prompt: string): Promise<string | null> {
  if (!isGeminiConfigured) return null;
  try {
    const model = getModel();
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error('[ChargeShare] Gemini request failed:', error);
    return null;
  }
}

/**
 * Send a prompt expecting a JSON response.
 * Returns the parsed object, or null on failure.
 */
export async function askGeminiJson<T = unknown>(prompt: string): Promise<T | null> {
  if (!isGeminiConfigured) return null;
  try {
    const model = getClient().getGenerativeModel({
      model: 'gemini-2.0-flash',
      generationConfig: { responseMimeType: 'application/json' },
    });
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    // Strip markdown code fences if Gemini wraps in ```json ... ```
    const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    return JSON.parse(clean) as T;
  } catch (error) {
    console.error('[ChargeShare] Gemini JSON request failed:', error);
    return null;
  }
}

/**
 * Start a multi-turn chat session.
 * Returns null when Gemini is not configured.
 */
export function startChat(systemInstruction?: string): ChatSession | null {
  if (!isGeminiConfigured) return null;
  const model = getClient().getGenerativeModel({
    model: 'gemini-2.0-flash',
    ...(systemInstruction ? { systemInstruction } : {}),
  });
  return model.startChat({ history: [] });
}
