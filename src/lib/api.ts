import type { AppLanguage, AppNotification, Booking, UserProfile, Worker } from '@/types';

const EMAIL_STORAGE_KEY = 'locallink_user_email';

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

function getHeaders(): HeadersInit {
  const email = localStorage.getItem(EMAIL_STORAGE_KEY) || '';
  return {
    'Content-Type': 'application/json',
    ...(email ? { 'x-user-email': email } : {}),
  };
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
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
    throw new Error(message);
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
  login: async (payload: { name?: string; email: string }) => {
    const data = await request<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    localStorage.setItem(EMAIL_STORAGE_KEY, data.user.email);
    return data;
  },
  clearSessionEmail: () => localStorage.removeItem(EMAIL_STORAGE_KEY),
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
