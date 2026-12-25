import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { WorkerCard } from '@/components/WorkerCard';
import type { Worker } from '@/types';
import { cn } from '@/lib/utils';

const TRADES = [
  'All',
  'Electrician',
  'Plumber',
  'AC Technician',
  'Home Cleaner',
  'Carpenter',
  'Appliance Repair',
];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toggleFavorite } = useApp();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [trade, setTrade] = useState(searchParams.get('trade') || 'All');
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Search Workers | LocalLink AI';
    let active = true;
    setLoading(true);
    api
      .getWorkers({ q: query, trade: trade === 'All' ? '' : trade })
      .then((res) => {
        if (active) setWorkers(res.workers);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, trade]);

  const handleToggleFav = async (workerId: number) => {
    const isFav = await toggleFavorite(workerId);
    setWorkers((prev) =>
      prev.map((w) => (w.id === workerId ? { ...w, isFavorite: isFav } : w))
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">Find Local Professionals</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Verified workers with transparent hourly pricing.
        </p>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchParams((prev) => {
              const next = new URLSearchParams(prev);
              if (e.target.value) next.set('q', e.target.value);
              else next.delete('q');
              return next;
            });
          }}
          placeholder="Search by name, trade, or skill..."
          className="w-full h-10 rounded-lg border border-input bg-card pl-9 pr-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {TRADES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setTrade(item);
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                if (item !== 'All') next.set('trade', item);
                else next.delete('trade');
                return next;
              });
            }}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
              trade === item
                ? 'bg-primary text-white border-primary'
                : 'bg-card text-foreground border-border hover:bg-muted'
            )}
          >
            {item}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground py-8 text-center">Loading workers...</p>
      ) : workers.length === 0 ? (
        <div className="bg-card rounded-xl border border-border p-10 text-center text-sm text-muted-foreground">
          No workers matched your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {workers.map((w) => (
            <WorkerCard
              key={w.id}
              worker={w}
              onToggleFavorite={handleToggleFav}
              filledHeartWhenFavorite
            />
          ))}
        </div>
      )}
    </div>
  );
}
