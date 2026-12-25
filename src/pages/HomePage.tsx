import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarCheck,
  Heart,
  Home as HomeIcon,
  MapPin,
  Sparkles,
  Utensils,
  Users,
  Wrench,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { WorkerCard } from '@/components/WorkerCard';
import type { Worker } from '@/types';

const CATEGORIES = [
  { name: 'Technical Services', count: '6 services', icon: Wrench, trade: 'Electrician' },
  { name: 'Home Services', count: '4 services', icon: HomeIcon, trade: 'Home Cleaner' },
  { name: 'Food Services', count: '5 services', icon: Utensils, trade: 'Cook' },
  { name: 'Women Home Businesses', count: '6 services', icon: Heart, trade: 'Tailor' },
  { name: 'Education', count: '3 services', icon: BookOpen, trade: 'Tutor' },
];

const QUICK_SEARCHES = ['Plumber', 'Electrician', 'Cook', 'Tailor', 'Tutor', 'Cleaner'];

export function HomePage() {
  const navigate = useNavigate();
  const { user, toggleFavorite } = useApp();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [query, setQuery] = useState('');
  const [city, setCity] = useState(user?.city || 'Pune');
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    document.title = 'LocalLink AI — AI-Powered Local Services';
    api.getWorkers().then((res) => setWorkers(res.workers));
  }, []);

  useEffect(() => {
    if (user?.city) setCity(user.city);
  }, [user?.city]);

  const handleToggleFav = async (workerId: number) => {
    const isFav = await toggleFavorite(workerId);
    setWorkers((prev) =>
      prev.map((w) => (w.id === workerId ? { ...w, isFavorite: isFav } : w))
    );
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        setCity(user?.city || 'Pune');
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <section className="navy-gradient relative overflow-hidden rounded-3xl px-5 py-8 text-white card-shadow sm:px-8 sm:py-10">
        <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/5" />
        <div className="relative mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-orange-400" />
            AI-Powered Local Services
          </div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            Find Trusted Local Workers
            <span className="block text-[#ff7138]">Near You Instantly</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-white/80 sm:text-base">
            Discover verified electricians, cooks, tailors, tutors, and more in your area —
            matched by AI recommendations.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/search?q=${encodeURIComponent(query)}&city=${encodeURIComponent(city)}`);
            }}
            className="mx-auto mt-7 flex max-w-3xl flex-col gap-2 rounded-2xl bg-white p-2 text-foreground sm:flex-row"
          >
            <div className="relative flex-1">
              <Sparkles className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-orange-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try: Need an electrician near me"
                className="h-11 w-full rounded-lg pl-10 pr-3 text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="relative sm:w-44">
              <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City or area"
                className="h-11 w-full rounded-lg border-t border-border pl-9 pr-10 text-sm outline-none sm:border-l"
              />
              <button
                type="button"
                onClick={handleDetectLocation}
                title="Detect my location"
                aria-label="Detect my location"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-primary hover:bg-muted"
              >
                <MapPin className={locating ? 'h-4 w-4 animate-pulse' : 'h-4 w-4'} />
              </button>
            </div>
            <button
              type="submit"
              className="h-11 rounded-lg bg-accent px-6 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
            >
              Search
            </button>
          </form>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {QUICK_SEARCHES.map((item) => (
              <Link
                key={item}
                to={`/search?q=${encodeURIComponent(item)}`}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium transition-colors hover:bg-white/20"
              >
                {item}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { value: '2,400+', label: 'Verified Workers', icon: Users },
          { value: '18,000+', label: 'Services Completed', icon: CalendarCheck },
          { value: '120+', label: 'Cities Served', icon: Building2 },
          { value: '9,500+', label: 'Happy Customers', icon: Heart },
        ].map((stat) => (
          <div key={stat.label} className="card-shadow rounded-xl border border-border bg-card p-4 text-center">
            <stat.icon className="mx-auto mb-2 h-5 w-5 text-primary" />
            <p className="text-lg font-bold text-foreground">{stat.value}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold text-foreground">Browse by Category</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((category) => {
            const Icon = category.icon;
            return (
              <Link
                key={category.name}
                to={`/search?trade=${encodeURIComponent(category.trade)}&city=${encodeURIComponent(city)}`}
                className="card-shadow group flex min-h-32 flex-col items-center justify-center rounded-2xl border border-border bg-card p-4 text-center transition-all hover:-translate-y-1 hover:border-primary"
              >
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold leading-5 text-foreground">{category.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{category.count}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent" />
            <h2 className="text-lg font-bold text-foreground">AI-Recommended Near You</h2>
          </div>
          <Link to="/search" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
            See all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workers.slice(0, 6).map((worker) => (
            <WorkerCard
              key={worker.id}
              worker={worker}
              onToggleFavorite={handleToggleFav}
              filledHeartWhenFavorite
            />
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-orange-100 bg-orange-50 p-5">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-foreground">Supporting Women Entrepreneurs</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Discover talented women-led home businesses — tailors, beauticians, mehendi artists,
              bakers, and more.
            </p>
          </div>
          <Link
            to="/search"
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
          >
            Explore
          </Link>
        </div>
      </section>
    </div>
  );
}
