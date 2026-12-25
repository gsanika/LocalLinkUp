import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Calendar,
  ChevronDown,
  House,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Search,
  Settings,
  User,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn, getInitial } from '@/lib/utils';
import { AssistantWidget } from '@/components/AssistantWidget';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const { t } = useTranslation();
  const { user, notifications, markAllNotificationsRead, logout } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navItems = [
    { to: '/', label: t('nav.home'), icon: House },
    { to: '/search', label: t('nav.search'), icon: Search },
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { to: '/bookings', label: t('nav.bookings'), icon: Calendar },
    { to: '/chat', label: t('nav.chat'), icon: MessageCircle },
    { to: '/profile', label: t('nav.profile'), icon: User },
  ];

  const mobileNavItems = navItems.slice(0, 5);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const userName = user?.name || 'Sanika Galgunde';
  const userRoleLabel = user?.role === 'worker' ? t('role.worker') : t('role.customer');
  const initial = getInitial(userName);

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <div className="min-h-screen bg-background font-inter">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-full w-64 flex-col z-40 bg-sidebar">
        <Link
          to="/"
          className="flex items-center gap-3 px-6 py-5 border-b border-[hsl(var(--sidebar-border))]"
        >
          <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center text-white text-sm font-bold shrink-0">
            L
          </div>
          <div className="min-w-0">
            <p className="font-bold text-white text-base tracking-tight leading-5">
              {t('brandName')}
            </p>
            <p className="text-xs text-sidebar-foreground leading-4">{t('brandSubtitle')}</p>
          </div>
        </Link>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 h-10 rounded-lg text-sm font-medium transition-all',
                  active
                    ? 'bg-accent text-white'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-white'
                )}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-3 py-4 border-t border-[hsl(var(--sidebar-border))]">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
              <span className="text-accent text-sm font-semibold">{initial}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{userName}</p>
              <p className="text-xs text-sidebar-foreground truncate">{userRoleLabel}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title={t('header.signOut')}
              className="text-sidebar-foreground hover:text-white transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="lg:ml-64 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
          <div className="flex items-center justify-between px-4 lg:px-6 h-14">
            {/* Mobile Brand */}
            <Link to="/" className="flex items-center gap-2 lg:hidden">
              <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center text-white text-xs font-bold">
                L
              </div>
              <span className="font-bold text-primary text-sm">{t('brandMobile')}</span>
            </Link>

            {/* Desktop Spacer */}
            <div className="hidden lg:block" />

            {/* Right Controls */}
            <div className="flex items-center gap-2">
              {/* Notifications */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={notifOpen}
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    setMenuOpen(false);
                  }}
                  className="inline-flex items-center justify-center h-8 rounded-md px-3 text-xs relative hover:bg-muted transition-colors"
                >
                  <Bell className="w-5 h-5 text-foreground" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-accent" />
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="dialog"
                    className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-border bg-popover p-3 shadow-lg z-50"
                  >
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-border">
                      <span className="text-sm font-semibold">{t('header.notifications')}</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          {t('header.markAllRead')}
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-4 text-center">
                        {t('header.noNotifications')}
                      </p>
                    ) : (
                      <div className="max-h-64 overflow-y-auto space-y-2">
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            className={cn(
                              'rounded-lg p-2.5 text-left border border-transparent',
                              !n.read ? 'bg-secondary/70' : 'bg-transparent'
                            )}
                          >
                            <p className="text-xs font-semibold text-foreground">{n.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* User Menu */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => {
                    setMenuOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  className="inline-flex items-center gap-2 h-8 rounded-md px-3 text-xs hover:bg-muted transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-white text-xs font-semibold">
                    {initial}
                  </div>
                  <span className="hidden sm:block text-sm font-medium text-foreground">
                    {userName}
                  </span>
                  <ChevronDown className="w-3 h-3 hidden sm:block text-foreground" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-48 rounded-xl border border-border bg-popover p-1.5 shadow-lg z-50"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/profile');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted text-left transition-colors"
                    >
                      <User className="w-4 h-4 text-muted-foreground" />
                      {t('header.viewProfile')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/profile?tab=settings');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted text-left transition-colors"
                    >
                      <Settings className="w-4 h-4 text-muted-foreground" />
                      {t('header.settings')}
                    </button>
                    <div className="my-1 border-t border-border" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-destructive/10 text-destructive text-left transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      {t('header.signOut')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 pb-20 lg:pb-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation (5 items matching reference) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-background border-t border-border">
        <div className="flex items-center justify-around h-16 px-2">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg transition-all',
                  active ? 'text-primary' : 'text-muted-foreground'
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <AssistantWidget />
    </div>
  );
}
