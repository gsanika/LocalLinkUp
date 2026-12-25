export type AppLanguage = 'en' | 'hi' | 'mr';
export type UserRole = 'customer' | 'worker';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  language: AppLanguage;
  phone: string;
  city: string;
  workerSkill: string;
  workerRate: number;
  workerBio: string;
  favoritesCount: number;
  unreadNotifications: number;
}

export interface Worker {
  id: number;
  name: string;
  trade: string;
  hourlyRate: number;
  rating: number;
  reviewsCount: number;
  etaMinutes: number;
  verified: boolean;
  availableNow: boolean;
  imageUrl: string;
  city: string;
  experienceYears: number;
  completedJobs: number;
  about: string;
  skills: string[];
  isFavorite: boolean;
}

export interface Booking {
  id: number;
  workerId: number;
  workerName: string;
  workerTrade: string;
  workerImageUrl: string;
  workerHourlyRate: number;
  serviceDate: string;
  serviceTime: string;
  address: string;
  notes: string;
  estimatedTotal: number;
  status: 'Confirmed' | 'In Progress' | 'Completed' | 'Cancelled';
  createdAt?: string;
}

export interface AppNotification {
  id: number;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}
