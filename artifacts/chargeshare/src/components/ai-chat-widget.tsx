/**
 * AiChatWidget — a floating bottom-right chat button that opens a panel
 * powered by Gemini multi-turn chat. Knows the platform context and the
 * user's role. Persists conversation for the browser session.
 */
import { useEffect, useRef, useState } from 'react';
import { Bot, Send, X, Sparkles, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { startChat, isGeminiConfigured } from '@/lib/gemini';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import type { ChatSession } from '@google/generative-ai';

interface Message {
  role: 'user' | 'model';
  text: string;
}

const SYSTEM_INSTRUCTION = `You are ChargeShare Assistant, a friendly and knowledgeable AI helper for ChargeShare — a peer-to-peer EV charging marketplace in Peshawar, Pakistan.

Platform basics:
- Drivers find and book home chargers owned by neighbours.
- Owners list their home chargers and earn from idle time.
- Prices are in Pakistani Rupees (PKR) per kWh.
- Connector types: Type 2 (most common for home charging), CCS2 (DC fast), CHAdeMO.
- Pricing modes: Fixed (set price) or Negotiable (driver and owner agree via offers).
- Booking flow: Driver requests → Owner responds/negotiates → Booking confirmed → Driver starts session → Session completed → Transaction recorded.
- The charging session is simulated (educational demo).

Keep answers short, helpful and conversational. If asked about specific bookings or chargers you don't have data for, say so and suggest the user check the relevant page. No emojis in responses.`;

export function AiChatWidget() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatRef = useRef<ChatSession | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isGeminiConfigured) return null;

  function ensureChat() {
    if (!chatRef.current) {
      const roleContext = profile
        ? ` The user is signed in as ${profile.full_name ?? 'a user'} with role: ${profile.role}.`
        : ' The user is not signed in.';
      chatRef.current = startChat(SYSTEM_INSTRUCTION + roleContext);
    }
    return chatRef.current;
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;

    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);

    try {
      const chat = ensureChat();
      if (!chat) throw new Error('Chat not available.');
      const result = await chat.sendMessage(text);
      const reply = result.response.text();
      setMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch {
      setMessages((prev) => [...prev, { role: 'model', text: 'Something went wrong. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        data-testid="button-ai-chat-toggle"
        className={cn(
          'fixed bottom-20 right-4 z-50 flex h-12 w-12 items-center justify-center rounded-full border border-primary/30 bg-background shadow-lg transition-all duration-200 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:bottom-6',
          open && 'bg-primary/10',
        )}
      >
        {open ? <X className="h-5 w-5 text-foreground" /> : <Bot className="h-5 w-5 text-primary" />}
        {/* Pulsing dot */}
        <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-50" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-primary" />
        </span>
      </button>

      {/* Chat panel */}
      {open && (
        <div
          className="fixed bottom-36 right-4 z-50 flex w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl md:bottom-20"
          data-testid="ai-chat-panel"
        >
          {/* Header */}
          <div className="flex items-center gap-2.5 border-b border-border bg-card px-4 py-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">ChargeShare AI</p>
              <p className="text-[10px] text-muted-foreground">Powered by Gemini</p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3" style={{ maxHeight: '340px' }}>
            {messages.length === 0 && (
              <div className="mt-4 text-center">
                <Bot className="mx-auto h-8 w-8 text-primary/50" />
                <p className="mt-2 text-sm font-medium text-foreground">Hi, I'm your ChargeShare assistant.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ask me about EV charging, how the platform works, or what connector your car uses.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {['How does negotiation work?', 'What connector does a Peugeot e-208 use?', 'What\'s a fair price per kWh?'].map((q) => (
                    <button
                      key={q}
                      onClick={() => { setInput(q); }}
                      className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div
                key={i}
                className={cn(
                  'mb-3 max-w-[88%] rounded-xl px-3 py-2 text-sm leading-relaxed',
                  msg.role === 'user'
                    ? 'ml-auto bg-primary text-primary-foreground'
                    : 'mr-auto border border-border bg-card text-foreground',
                )}
              >
                {msg.text}
              </div>
            ))}
            {loading && (
              <div className="mb-3 mr-auto flex max-w-[88%] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin text-primary" />
                Thinking…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="flex gap-2 border-t border-border p-3">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder="Ask anything…"
              className="h-9 text-sm"
              data-testid="input-ai-chat"
              disabled={loading}
            />
            <Button
              size="sm"
              className="h-9 w-9 shrink-0 p-0"
              onClick={() => void send()}
              disabled={!input.trim() || loading}
              data-testid="button-ai-chat-send"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
