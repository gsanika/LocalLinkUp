import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calendar, Heart, Star, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import type { Booking } from '@/types';

const ACTIVITY_DATA = [
  { month: 'Jul', bookings: 2 },
  { month: 'Aug', bookings: 4 },
  { month: 'Sep', bookings: 3 },
  { month: 'Oct', bookings: 5 },
  { month: 'Nov', bookings: 4 },
  { month: 'Dec', bookings: 6 },
];

export function DashboardPage() {
  const { favorites } = useApp();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [workerCount, setWorkerCount] = useState(0);

  useEffect(() => {
    document.title = 'Dashboard | LocalLink AI';
    api.getBookings().then((r) => setBookings(r.bookings));
    api.getWorkers().then((r) => setWorkerCount(r.workers.length));
  }, []);

  const stats = [
    { label: 'Active Bookings', value: bookings.length, icon: Calendar },
    { label: 'Saved Favorites', value: favorites.length, icon: Heart },
    { label: 'Verified Workers', value: workerCount, icon: Users },
    { label: 'Avg Rating', value: '4.8', icon: Star },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Overview of your bookings and favorite local services.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="bg-card rounded-xl border border-border card-shadow p-4"
            >
              <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center mb-3">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            </div>
          );
        })}
      </div>

      <div className="bg-card rounded-xl border border-border card-shadow p-5">
        <h2 className="text-sm font-bold text-foreground mb-4">Bookings Activity</h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ACTIVITY_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e1e7ef" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#65758b' }} />
              <YAxis tick={{ fontSize: 12, fill: '#65758b' }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="bookings" fill="#0a235c" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
