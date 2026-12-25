import type { AppLanguage, AppNotification, Booking, UserProfile, Worker } from '@/types';

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

function getHeaders(): HeadersInit {
  return { 'Content-Type': 'application/json' };
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'same-origin',
    headers: {
      ...getHeaders(),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json errors
    }
    throw new ApiError(message, res.status);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getProfile: () => request<{ user: UserProfile }>('/api/profile'),
  updateProfile: (payload: {
    name?: string;
    language?: AppLanguage;
    phone?: string;
    city?: string;
  }) =>
    request<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  joinAsWorker: (payload: {
    skill: string;
    hourlyRate: number;
    bio: string;
    city: string;
  }) =>
    request<{ user: UserProfile }>('/api/profile/join-worker', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  switchToCustomer: () =>
    request<{ user: UserProfile }>('/api/profile/switch-customer', {
      method: 'POST',
    }),
  getAuthConfig: () =>
    request<{ emailVerificationRequired: boolean }>('/api/auth/config'),
  register: (payload: { name: string; email: string; password: string }) =>
    request<{ message?: string; user?: UserProfile; emailVerificationRequired: boolean }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  login: (payload: { email: string; password: string }) =>
    request<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyEmail: (token: string) =>
    request<{ user: UserProfile; welcomeEmailSent: boolean }>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  resendVerification: (email: string) =>
    request<{ message: string }>('/api/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  getFavorites: () => request<{ favorites: Worker[] }>('/api/favorites'),
  toggleFavorite: (workerId: number) =>
    request<{ workerId: number; isFavorite: boolean; favorites: Worker[] }>(
      `/api/favorites/${workerId}/toggle`,
      { method: 'POST' }
    ),
  getWorkers: (params?: { q?: string; trade?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.trade && params.trade !== 'all') qs.set('trade', params.trade);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ workers: Worker[] }>(`/api/workers${suffix}`);
  },
  getWorker: (id: number) => request<{ worker: Worker }>(`/api/workers/${id}`),
  getBookings: () => request<{ bookings: Booking[] }>('/api/bookings'),
  createBooking: (payload: {
    workerId: number;
    serviceDate: string;
    serviceTime: string;
    address: string;
    notes: string;
  }) =>
    request<{ booking: Booking }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getNotifications: () => request<{ notifications: AppNotification[] }>('/api/notifications'),
  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read-all', { method: 'PATCH' }),
  sendChat: (message: string) =>
    request<{ reply: string; workers: Worker[] }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  getChatMessages: (conversationId: string) =>
    request<{ messages: Array<{ id: number; conversationId: string; sender: 'me' | 'them'; text: string; time: string }> }>(
      `/api/chat/messages?conversationId=${encodeURIComponent(conversationId)}`
    ),
  sendChatMessage: (payload: { conversationId: string; text: string; sender?: 'me' | 'them' }) =>
    request<{ message: { id: number; conversationId: string; sender: 'me' | 'them'; text: string; time: string } }>(
      '/api/chat/messages',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  askAssistant: (messages: AssistantMessage[]) =>
    request<{ reply: string; workers: Worker[] }>('/api/assistant', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),
};
