import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin } from 'lucide-react';
import { api } from '@/lib/api';
import type { Booking } from '@/types';

export function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Bookings | LocalLink AI';
    api
      .getBookings()
      .then((res) => setBookings(res.bookings))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
      <div>
        <h1 className="text-xl font-bold text-foreground">Your Bookings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Track scheduled visits and confirmed local services.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground py-8 text-center">Loading bookings...</p>
      ) : bookings.length === 0 ? (
        <div className="bg-card rounded-xl border border-border p-10 text-center">
          <p className="text-sm font-medium text-foreground">No bookings yet</p>
          <Link
            to="/search"
            className="inline-flex mt-3 items-center justify-center h-9 px-4 rounded-md bg-primary text-white text-xs font-medium"
          >
            Find a worker
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="bg-card rounded-xl border border-border card-shadow p-4 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <img
                src={b.workerImageUrl}
                alt={b.workerName}
                className="w-16 h-16 rounded-xl object-cover object-top shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">{b.workerName}</h3>
                    <p className="text-xs text-muted-foreground">{b.workerTrade}</p>
                  </div>
                  <span className="inline-flex items-center rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold text-primary">
                    {b.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {b.serviceDate}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {b.serviceTime}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {b.address}
                  </span>
                </div>
                {b.notes && (
                  <p className="text-xs text-muted-foreground mt-1.5">{b.notes}</p>
                )}
              </div>
              <div className="sm:text-right shrink-0">
                <p className="text-sm font-bold text-primary">₹{b.estimatedTotal}/hr</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
