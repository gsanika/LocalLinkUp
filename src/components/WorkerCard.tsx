import { BadgeCheck, Clock, Heart, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Worker } from '@/types';
import { cn } from '@/lib/utils';

interface WorkerCardProps {
  worker: Worker;
  onToggleFavorite?: (workerId: number) => void;
  filledHeartWhenFavorite?: boolean;
}

export function WorkerCard({
  worker,
  onToggleFavorite,
  filledHeartWhenFavorite = false,
}: WorkerCardProps) {
  const navigate = useNavigate();

  const handleCardClick = () => {
    navigate(`/workers/${worker.id}`);
  };

  return (
    <div
      onClick={handleCardClick}
      className="bg-card rounded-xl border border-border card-shadow hover:card-shadow-hover transition-all duration-200 cursor-pointer group overflow-hidden"
    >
      <div className="relative h-40 bg-gradient-to-br from-primary/10 to-accent/10 overflow-hidden">
        <img
          src={worker.imageUrl}
          alt={worker.name}
          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {worker.verified && (
          <span className="absolute top-2 left-2 verified-badge text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1 font-medium shadow-sm">
            <BadgeCheck className="w-3 h-3" />
            Verified
          </span>
        )}

        <button
          type="button"
          aria-label={worker.isFavorite ? `Remove ${worker.name} from favorites` : `Add ${worker.name} to favorites`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite?.(worker.id);
          }}
          className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-white/90 flex items-center justify-center shadow hover:bg-white transition-colors"
        >
          <Heart
            className={cn(
              'w-3.5 h-3.5 transition-colors',
              filledHeartWhenFavorite && worker.isFavorite
                ? 'fill-rose-500 text-rose-500'
                : 'text-muted-foreground hover:text-rose-500'
            )}
          />
        </button>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm text-foreground truncate">{worker.name}</h3>
            <p className="text-xs text-muted-foreground truncate">{worker.trade}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-sm font-bold text-primary">₹{worker.hourlyRate}/hr</p>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-2">
          <div className="flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
            <span className="text-xs font-semibold">{worker.rating.toFixed(1)}</span>
            <span className="text-xs text-muted-foreground">({worker.reviewsCount})</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{worker.etaMinutes}m</span>
          </div>
        </div>

        <div className="flex items-center gap-1 mt-2">
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full',
              worker.availableNow ? 'bg-green-500' : 'bg-amber-400'
            )}
          />
          <span
            className={cn(
              'text-xs font-medium',
              worker.availableNow ? 'text-green-600' : 'text-amber-600'
            )}
          >
            {worker.availableNow ? 'Available now' : 'Currently busy'}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/workers/${worker.id}`);
          }}
          className="inline-flex items-center justify-center whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-8 rounded-md px-3 w-full mt-3 bg-primary hover:bg-primary/90 text-white text-xs font-medium shadow"
        >
          View Profile &amp; Book
        </button>
      </div>
    </div>
  );
}
