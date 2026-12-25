import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Clock,
  Heart,
  MapPin,
  Star,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import type { Worker } from '@/types';
import { cn } from '@/lib/utils';

export function WorkerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toggleFavorite, refreshNotifications, showToast } = useApp();

  const [worker, setWorker] = useState<Worker | null>(null);
  const [loading, setLoading] = useState(true);
  const [serviceDate, setServiceDate] = useState('2026-12-26');
  const [serviceTime, setServiceTime] = useState('10:00 AM');
  const [address, setAddress] = useState('Kothrud, Pune');
  const [notes, setNotes] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.getWorker(Number(id));
        if (active) setWorker(res.worker);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const handleToggleFav = async () => {
    if (!worker) return;
    const isFav = await toggleFavorite(worker.id);
    setWorker((prev) => (prev ? { ...prev, isFavorite: isFav } : prev));
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!worker) return;
    setBookingLoading(true);
    try {
      await api.createBooking({
        workerId: worker.id,
        serviceDate,
        serviceTime,
        address,
        notes,
      });
      await refreshNotifications();
      showToast(`Booking confirmed with ${worker.name}!`);
      navigate('/bookings');
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center text-sm text-muted-foreground">
        Loading worker profile...
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">Worker not found.</p>
        <button
          type="button"
          onClick={() => navigate('/search')}
          className="mt-4 h-9 px-4 rounded-md bg-primary text-white text-xs font-medium"
        >
          Back to Search
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="bg-card rounded-2xl border border-border card-shadow overflow-hidden mb-5">
        <div className="relative h-56 bg-gradient-to-br from-primary/10 to-accent/10">
          <img
            src={worker.imageUrl}
            alt={worker.name}
            className="w-full h-full object-cover object-top"
          />
          {worker.verified && (
            <span className="absolute top-3 left-3 verified-badge text-white text-xs px-2.5 py-1 rounded-full flex items-center gap-1 font-medium shadow-sm">
              <BadgeCheck className="w-3.5 h-3.5" />
              Verified
            </span>
          )}
          <button
            type="button"
            onClick={handleToggleFav}
            aria-label="Toggle favorite"
            className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/95 flex items-center justify-center shadow hover:bg-white transition-colors"
          >
            <Heart
              className={cn(
                'w-4 h-4',
                worker.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-muted-foreground'
              )}
            />
          </button>
        </div>

        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-foreground">{worker.name}</h1>
              <p className="text-sm text-muted-foreground">{worker.trade}</p>
            </div>
            <p className="text-lg font-bold text-primary">₹{worker.hourlyRate}/hr</p>
          </div>

          <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1 text-foreground font-semibold">
              <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
              {worker.rating.toFixed(1)}{' '}
              <span className="text-muted-foreground font-normal">({worker.reviewsCount})</span>
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {worker.etaMinutes}m arrival
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {worker.city}
            </span>
            <span className="flex items-center gap-1">
              <Briefcase className="w-3.5 h-3.5" />
              {worker.experienceYears} yrs · {worker.completedJobs} jobs
            </span>
          </div>

          <p className="text-sm text-muted-foreground mt-4 leading-relaxed">{worker.about}</p>

          <div className="flex flex-wrap gap-2 mt-4">
            {worker.skills.map((s) => (
              <span
                key={s}
                className="px-2.5 py-1 rounded-md bg-secondary text-secondary-foreground text-xs font-medium"
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Booking Form */}
      <form
        onSubmit={handleBook}
        className="bg-card rounded-2xl border border-border card-shadow p-6 space-y-4"
      >
        <h2 className="text-base font-bold text-foreground">Book {worker.name}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">Date</label>
            <input
              type="date"
              required
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">Time Slot</label>
            <select
              value={serviceTime}
              onChange={(e) => setServiceTime(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option>09:00 AM</option>
              <option>10:00 AM</option>
              <option>12:00 PM</option>
              <option>03:00 PM</option>
              <option>05:30 PM</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-foreground block mb-1">Service Address</label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-foreground block mb-1">Issue Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Describe the issue briefly..."
            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <button
          type="submit"
          disabled={bookingLoading}
          className="w-full h-10 rounded-md bg-primary hover:bg-primary/90 text-white text-sm font-semibold shadow transition-colors disabled:opacity-60"
        >
          {bookingLoading ? 'Confirming...' : `Confirm Booking · ₹${worker.hourlyRate}/hr`}
        </button>
      </form>
    </div>
  );
}
