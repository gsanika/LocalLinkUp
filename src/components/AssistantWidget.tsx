import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Sparkles, X } from 'lucide-react';
import { api, type AssistantMessage } from '@/lib/api';
import type { Worker } from '@/types';

interface AssistantTurn {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  workers?: Worker[];
}

const GREETING: AssistantTurn = {
  id: 0,
  role: 'assistant',
  text: 'Hi! I can help you find local services, compare workers, or explain how to book. What do you need help with?',
};

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<AssistantTurn[]>([GREETING]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [open, turns, loading]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const userTurn: AssistantTurn = { id: Date.now(), role: 'user', text };
    const updatedTurns = [...turns, userTurn];
    setTurns(updatedTurns);
    setInput('');
    setLoading(true);

    const history: AssistantMessage[] = updatedTurns
      .filter((turn) => turn.id !== 0)
      .slice(-10)
      .map((turn) => ({
        role: turn.role,
        content: turn.text,
      }));

    try {
      const result = await api.askAssistant(history);
      setTurns((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: result.reply,
          workers: result.workers,
        },
      ]);
    } catch (error) {
      setTurns((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: error instanceof Error ? error.message : 'The assistant could not respond. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-20 right-4 z-40 lg:bottom-6">
      {open && (
        <section
          aria-label="LocalLink AI assistant"
          className="mb-3 flex h-[min(70vh,34rem)] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          <header className="flex items-center justify-between bg-primary px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold">LocalLink AI</h2>
                <p className="text-xs text-white/75">Service help and recommendations</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="rounded-md p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {turns.map((turn) => (
              <div key={turn.id} className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[90%] rounded-2xl px-3 py-2.5 text-sm leading-5 ${
                    turn.role === 'user'
                      ? 'rounded-br-md bg-primary text-white'
                      : 'rounded-bl-md bg-secondary text-foreground'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{turn.text}</p>
                  {turn.workers && turn.workers.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {turn.workers.map((worker) => (
                        <Link
                          key={worker.id}
                          to={`/workers/${worker.id}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-xs hover:border-primary"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-foreground">{worker.name}</span>
                            <span className="block truncate text-muted-foreground">{worker.trade}</span>
                          </span>
                          <span className="shrink-0 font-bold text-primary">₹{worker.hourlyRate}/hr</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <p className="text-xs text-muted-foreground" role="status">
                Finding an answer...
              </p>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={send} className="flex items-center gap-2 border-t border-border p-3">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={2000}
              placeholder="Ask a question..."
              aria-label="Ask the AI assistant"
              className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-1 focus:ring-ring"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary/90 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        className="ml-auto flex h-12 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-accent/90"
      >
        {open ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
        <span>{open ? 'Close' : 'Ask AI'}</span>
      </button>
    </div>
  );
}
