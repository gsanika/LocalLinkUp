import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError, api } from '@/lib/api';
import type { AppLanguage, AppNotification, UserProfile, Worker } from '@/types';

interface AppContextValue {
  user: UserProfile | null;
  favorites: Worker[];
  notifications: AppNotification[];
  loading: boolean;
  isSignedOut: boolean;
  emailVerificationRequired: boolean;
  toast: string | null;
  showToast: (message: string) => void;
  refreshProfile: () => Promise<void>;
  refreshFavorites: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
  changeLanguage: (language: AppLanguage) => Promise<void>;
  toggleFavorite: (workerId: number) => Promise<boolean>;
  joinAsWorker: (payload: {
    skill: string;
    hourlyRate: number;
    bio: string;
    city: string;
  }) => Promise<void>;
  switchToCustomer: () => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  logout: () => Promise<void>;
  register: (payload: { name: string; email: string; password: string }) => Promise<boolean>;
  resendVerification: (email: string) => Promise<void>;
  login: (payload: { email: string; password: string }) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { i18n, t } = useTranslation();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [favorites, setFavorites] = useState<Worker[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSignedOut, setIsSignedOut] = useState(false);
  const [emailVerificationRequired, setEmailVerificationRequired] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const refreshProfile = useCallback(async () => {
    const data = await api.getProfile();
    setUser(data.user);
    if (data.user.language && i18n.language !== data.user.language) {
      await i18n.changeLanguage(data.user.language);
      localStorage.setItem('locallink_language', data.user.language);
    }
  }, [i18n]);

  const refreshFavorites = useCallback(async () => {
    const data = await api.getFavorites();
    setFavorites(data.favorites);
  }, []);

  const refreshNotifications = useCallback(async () => {
    const data = await api.getNotifications();
    setNotifications(data.notifications);
  }, []);

  useEffect(() => {
    let active = true;
    const verificationToken = new URLSearchParams(window.location.hash.slice(1)).get('verify');
    const clearVerificationToken = () => {
      if (!verificationToken) return;
      window.history.replaceState(
        {},
        document.title,
        `${window.location.pathname}${window.location.search}`
      );
    };

    (async () => {
      try {
        const authConfig = await api.getAuthConfig();
        if (!active) return;
        setEmailVerificationRequired(authConfig.emailVerificationRequired);
        const verification = verificationToken
          ? await api.verifyEmail(verificationToken)
          : null;
        const profileRes = verification || (await api.getProfile());
        if (!active) return;
        clearVerificationToken();
        setUser(profileRes.user);
        setIsSignedOut(false);

        const [favRes, notifRes] = await Promise.all([
          api.getFavorites(),
          api.getNotifications(),
        ]);
        if (!active) return;
        setFavorites(favRes.favorites);
        setNotifications(notifRes.notifications);
        const savedLang = localStorage.getItem('locallink_language') as AppLanguage | null;
        const effectiveLang = savedLang || profileRes.user.language || 'mr';
        if (i18n.language !== effectiveLang) {
          await i18n.changeLanguage(effectiveLang);
        }
        if (verification) {
          showToast(
            verification.welcomeEmailSent
              ? t('auth.welcomeSent')
              : t('auth.welcomeNotSent')
          );
        }
      } catch (err) {
        if (!active) return;
        clearVerificationToken();
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          setFavorites([]);
          setNotifications([]);
          setIsSignedOut(true);
        } else {
          console.error('Failed to bootstrap app:', err);
          setToast(
            err instanceof Error
              ? err.message
              : 'Unable to load your account. Please try again.'
          );
          setIsSignedOut(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [i18n, showToast, t]);

  const updateName = useCallback(
    async (name: string) => {
      const res = await api.updateProfile({ name });
      setUser(res.user);
      showToast(t('profile.nameSaved'));
    },
    [showToast, t]
  );

  const changeLanguage = useCallback(
    async (language: AppLanguage) => {
      localStorage.setItem('locallink_language', language);
      await i18n.changeLanguage(language);
      try {
        const res = await api.updateProfile({ language });
        setUser(res.user);
      } catch (err) {
        console.error('Failed to persist language:', err);
      }
    },
    [i18n]
  );

  const toggleFavorite = useCallback(
    async (workerId: number) => {
      const res = await api.toggleFavorite(workerId);
      setFavorites(res.favorites);
      setUser((prev) => (prev ? { ...prev, favoritesCount: res.favorites.length } : prev));
      showToast(res.isFavorite ? t('profile.favoriteAdded') : t('profile.favoriteRemoved'));
      return res.isFavorite;
    },
    [showToast, t]
  );

  const joinAsWorker = useCallback(
    async (payload: { skill: string; hourlyRate: number; bio: string; city: string }) => {
      const res = await api.joinAsWorker(payload);
      setUser(res.user);
      await refreshNotifications();
      showToast(t('profile.workerActivated'));
    },
    [refreshNotifications, showToast, t]
  );

  const switchToCustomer = useCallback(async () => {
    const res = await api.switchToCustomer();
    setUser(res.user);
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUser((prev) => (prev ? { ...prev, unreadNotifications: 0 } : prev));
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch (err) {
      console.error('Could not revoke the server session:', err);
      showToast('Could not confirm sign out with the server. Please try again.');
    }
    setUser(null);
    setFavorites([]);
    setNotifications([]);
    setIsSignedOut(true);
  }, [showToast]);

  const register = useCallback(
    async (payload: { name: string; email: string; password: string }) => {
      const result = await api.register(payload);
      if (result.user) {
        setUser(result.user);
        setIsSignedOut(false);
        await Promise.all([refreshFavorites(), refreshNotifications()]);
        showToast(t('auth.accountCreated'));
      }
      return result.emailVerificationRequired;
    },
    [refreshFavorites, refreshNotifications, showToast, t]
  );

  const resendVerification = useCallback(async (email: string) => {
    await api.resendVerification(email);
  }, []);

  const login = useCallback(
    async (payload: { email: string; password: string }) => {
      const res = await api.login(payload);
      setUser(res.user);
      setIsSignedOut(false);
      await Promise.all([refreshFavorites(), refreshNotifications()]);
    },
    [refreshFavorites, refreshNotifications]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        favorites,
        notifications,
        loading,
        isSignedOut,
        emailVerificationRequired,
        toast,
        showToast,
        refreshProfile,
        refreshFavorites,
        refreshNotifications,
        updateName,
        changeLanguage,
        toggleFavorite,
        joinAsWorker,
        switchToCustomer,
        markAllNotificationsRead,
        logout,
        register,
        resendVerification,
        login,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 z-50 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white shadow-lg transition-all"
        >
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
