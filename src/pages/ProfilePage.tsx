import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronDown,
  ChevronRight,
  Heart,
  LogOut,
  Pen,
  Save,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { WorkerCard } from '@/components/WorkerCard';
import { Modal } from '@/components/Modal';
import { cn, getInitial } from '@/lib/utils';
import type { AppLanguage } from '@/types';

const LANGUAGE_OPTIONS: { value: AppLanguage; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिंदी' },
  { value: 'mr', label: 'मराठी' },
];

const NOTIF_PREFS_KEY = 'locallink_notif_prefs';

export function ProfilePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    favorites,
    updateName,
    changeLanguage,
    toggleFavorite,
    joinAsWorker,
    switchToCustomer,
    logout,
  } = useApp();

  const initialTab = searchParams.get('tab') === 'settings' ? 'settings' : 'favorites';
  const [activeTab, setActiveTab] = useState<'favorites' | 'settings'>(initialTab);

  // Sync tab when query param changes
  useEffect(() => {
    const param = searchParams.get('tab');
    if (param === 'settings') setActiveTab('settings');
    else if (param === 'favorites') setActiveTab('favorites');
  }, [searchParams]);

  // Document title matches reference
  useEffect(() => {
    document.title = t('profile.pageTitle');
  }, [t]);

  // Inline name edit state
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(user?.name || 'Sanika Galgunde');
  const [savingName, setSavingName] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user?.name && !isEditingName) {
      setNameDraft(user.name);
    }
  }, [user?.name, isEditingName]);

  useEffect(() => {
    if (isEditingName) {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    }
  }, [isEditingName]);

  // Language dropdown state (custom Radix-like listbox matching reference)
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setLangOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Modals
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [settingsModal, setSettingsModal] = useState<
    null | 'notifications' | 'help' | 'privacy' | 'terms'
  >(null);

  // Worker onboarding form
  const [skill, setSkill] = useState(user?.workerSkill || 'Electrician');
  const [hourlyRate, setHourlyRate] = useState(String(user?.workerRate || 350));
  const [city, setCity] = useState(user?.city || 'Pune');
  const [bio, setBio] = useState(user?.workerBio || '');
  const [submittingWorker, setSubmittingWorker] = useState(false);

  // Notification preferences
  const [notifPrefs, setNotifPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(NOTIF_PREFS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return { bookings: true, chat: true, offers: false };
  });

  const updateNotifPref = (key: 'bookings' | 'chat' | 'offers') => {
    setNotifPrefs((prev: { bookings: boolean; chat: boolean; offers: boolean }) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleSaveName = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    setSavingName(true);
    try {
      await updateName(trimmed);
      setIsEditingName(false);
    } finally {
      setSavingName(false);
    }
  };

  const handleTabChange = (tab: 'favorites' | 'settings') => {
    setActiveTab(tab);
    setSearchParams(tab === 'settings' ? { tab: 'settings' } : {}, { replace: true });
  };

  const handleWorkerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingWorker(true);
    try {
      await joinAsWorker({
        skill,
        hourlyRate: Number(hourlyRate) || 350,
        city,
        bio,
      });
      setWorkerModalOpen(false);
    } finally {
      setSubmittingWorker(false);
    }
  };

  const displayName = user?.name || 'Sanika Galgunde';
  const displayEmail = user?.email || 'galgundesanika@gmail.com';
  const currentLang = (i18n.language as AppLanguage) || user?.language || 'mr';
  const currentLangLabel =
    LANGUAGE_OPTIONS.find((opt) => opt.value === currentLang)?.label || 'मराठी';
  const roleLabel = user?.role === 'worker' ? t('role.worker') : t('role.customer');

  const settingsRows: {
    key: 'notifications' | 'help' | 'privacy' | 'terms';
    emoji: string;
    label: string;
  }[] = [
    { key: 'notifications', emoji: '🔔', label: t('settings.notifications') },
    { key: 'help', emoji: '❓', label: t('settings.help') },
    { key: 'privacy', emoji: '🔒', label: t('settings.privacy') },
    { key: 'terms', emoji: '📄', label: t('settings.terms') },
  ];

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      {/* A. Profile Header Card */}
      <div className="bg-card rounded-2xl border border-border card-shadow p-6 mb-6">
        <div className="flex items-center gap-4">
          {/* Avatar */}
          <div className="w-16 h-16 rounded-full bg-primary text-white text-xl font-bold flex items-center justify-center shrink-0 select-none">
            {getInitial(displayName)}
          </div>

          {/* Info stack */}
          <div className="flex-1 min-w-0">
            {!isEditingName ? (
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-lg leading-7 text-foreground truncate">
                  {displayName}
                </h2>
                <button
                  type="button"
                  aria-label="Edit name"
                  onClick={() => {
                    setNameDraft(displayName);
                    setIsEditingName(true);
                  }}
                  className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                >
                  <Pen className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2 items-center">
                <input
                  ref={nameInputRef}
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                    if (e.key === 'Escape') {
                      setNameDraft(displayName);
                      setIsEditingName(false);
                    }
                  }}
                  placeholder={t('profile.editNamePlaceholder')}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 shadow-sm transition-colors h-8 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
                <button
                  type="button"
                  disabled={savingName}
                  onClick={handleSaveName}
                  aria-label={t('profile.save')}
                  className="inline-flex items-center justify-center h-8 rounded-md px-3 text-xs bg-primary text-white hover:bg-primary/90 shadow transition-colors shrink-0 disabled:opacity-60"
                >
                  <Save className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(displayName);
                    setIsEditingName(false);
                  }}
                  aria-label={t('profile.cancel')}
                  className="inline-flex items-center justify-center h-8 rounded-md px-3 text-xs hover:bg-accent hover:text-accent-foreground transition-colors shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <p className="text-sm text-muted-foreground truncate">{displayEmail}</p>
            <span className="inline-flex items-center rounded-md border border-transparent bg-secondary text-secondary-foreground px-2.5 py-0.5 font-semibold mt-1 text-xs">
              {roleLabel}
            </span>
          </div>
        </div>

        {/* Action Button Row */}
        <div className="flex gap-3 mt-5">
          {user?.role === 'worker' ? (
            <button
              type="button"
              onClick={switchToCustomer}
              className="flex-1 h-9 px-4 py-2 text-sm font-medium rounded-md border border-input bg-transparent shadow-sm hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              {t('profile.switchToCustomer')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setWorkerModalOpen(true)}
              className="flex-1 h-9 px-4 py-2 text-sm font-medium rounded-md border border-input bg-transparent shadow-sm hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              {t('profile.joinAsWorker')}
            </button>
          )}
          <button
            type="button"
            aria-label={t('profile.logoutConfirm')}
            onClick={() => setLogoutModalOpen(true)}
            className="inline-flex items-center justify-center h-9 px-4 py-2 rounded-md border bg-transparent shadow-sm text-destructive border-destructive/30 hover:bg-destructive/5 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* B. Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Profile sections"
        className="inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground w-full mb-4"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'favorites'}
          onClick={() => handleTabChange('favorites')}
          className={cn(
            'flex-1 inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium transition-all h-7',
            activeTab === 'favorites'
              ? 'bg-background text-foreground shadow'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {t('profile.favoritesTab', { count: favorites.length })}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          onClick={() => handleTabChange('settings')}
          className={cn(
            'flex-1 inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium transition-all h-7',
            activeTab === 'settings'
              ? 'bg-background text-foreground shadow'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {t('profile.settingsTab')}
        </button>
      </div>

      {/* C. Tab 1: Favorites */}
      {activeTab === 'favorites' && (
        <div role="tabpanel" className="mt-2">
          {favorites.length === 0 ? (
            <div className="bg-card rounded-xl border border-border p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                <Heart className="w-5 h-5 text-muted-foreground" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('profile.noFavoritesTitle')}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
                {t('profile.noFavoritesDesc')}
              </p>
              <button
                type="button"
                onClick={() => navigate('/search')}
                className="mt-4 inline-flex items-center justify-center h-9 px-4 rounded-md bg-primary text-white text-xs font-medium hover:bg-primary/90 shadow transition-colors"
              >
                {t('profile.browseWorkers')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {favorites.map((worker) => (
                <WorkerCard
                  key={worker.id}
                  worker={worker}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* D. Tab 2: Settings */}
      {activeTab === 'settings' && (
        <div role="tabpanel" className="mt-2 space-y-3">
          {/* Card 1: Language Selector (flat bordered card, no shadow) */}
          <div className="bg-card rounded-xl border border-border p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="text-base leading-none">
                  🌐
                </span>
                <span className="text-sm font-medium text-foreground">
                  {t('settings.language')}
                </span>
              </div>

              <div className="relative" ref={langRef}>
                <button
                  type="button"
                  role="combobox"
                  aria-expanded={langOpen}
                  aria-haspopup="listbox"
                  onClick={() => setLangOpen((prev) => !prev)}
                  className="flex items-center justify-between w-36 h-8 text-sm rounded-md border border-input bg-transparent px-3 py-2 shadow-sm hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <span className="truncate">{currentLangLabel}</span>
                  <ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
                </button>

                {langOpen && (
                  <div
                    role="listbox"
                    className="absolute right-0 mt-1 w-36 rounded-md border border-border bg-popover p-1 shadow-md z-40"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={currentLang === opt.value}
                        onClick={() => {
                          changeLanguage(opt.value);
                          setLangOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between rounded-sm px-2.5 py-1.5 text-sm text-left transition-colors',
                          currentLang === opt.value
                            ? 'bg-secondary font-medium text-foreground'
                            : 'hover:bg-muted/60 text-foreground'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card 2: Grouped Settings Rows (flat bordered card, no shadow) */}
          <div className="bg-card rounded-xl border border-border divide-y divide-border overflow-hidden">
            {settingsRows.map((row) => (
              <button
                key={row.key}
                type="button"
                onClick={() => setSettingsModal(row.key)}
                className="w-full flex items-center justify-between p-4 hover:bg-muted/40 text-left transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="text-base leading-none">
                    {row.emoji}
                  </span>
                  <span className="text-sm font-medium text-foreground">{row.label}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Join as a Worker Modal */}
      <Modal
        open={workerModalOpen}
        onClose={() => setWorkerModalOpen(false)}
        title={t('profile.workerModalTitle')}
        description={t('profile.workerModalDesc')}
      >
        <form onSubmit={handleWorkerSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              {t('profile.skillLabel')}
            </label>
            <select
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="Electrician">Electrician</option>
              <option value="Plumber">Plumber</option>
              <option value="AC Technician">AC Technician</option>
              <option value="Home Cleaner">Home Cleaner</option>
              <option value="Carpenter">Carpenter</option>
              <option value="Appliance Repair">Appliance Repair</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                {t('profile.rateLabel')}
              </label>
              <input
                type="number"
                min={100}
                max={5000}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                {t('profile.cityLabel')}
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              {t('profile.bioLabel')}
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              placeholder="Experience, tools, areas covered..."
            />
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWorkerModalOpen(false)}
              className="flex-1 h-9 rounded-md border border-input text-sm font-medium hover:bg-muted transition-colors"
            >
              {t('profile.cancel')}
            </button>
            <button
              type="submit"
              disabled={submittingWorker}
              className="flex-1 h-9 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {t('profile.activateWorker')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title={t('profile.logoutTitle')}
        description={t('profile.logoutDesc')}
      >
        <div className="flex gap-2 justify-end pt-2">
          <button
            type="button"
            onClick={() => setLogoutModalOpen(false)}
            className="h-9 px-4 rounded-md border border-input text-sm font-medium hover:bg-muted transition-colors"
          >
            {t('profile.cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              setLogoutModalOpen(false);
              logout();
            }}
            className="h-9 px-4 rounded-md bg-destructive text-destructive-foreground text-sm font-medium hover:bg-destructive/90 transition-colors"
          >
            {t('profile.logoutConfirm')}
          </button>
        </div>
      </Modal>

      {/* Settings Info Modals */}
      <Modal
        open={settingsModal === 'notifications'}
        onClose={() => setSettingsModal(null)}
        title={t('settings.notifications')}
      >
        <div className="space-y-3">
          {(
            [
              {
                key: 'bookings' as const,
                title: t('settings.notifBookings'),
                desc: t('settings.notifBookingsDesc'),
              },
              {
                key: 'chat' as const,
                title: t('settings.notifChat'),
                desc: t('settings.notifChatDesc'),
              },
              {
                key: 'offers' as const,
                title: t('settings.notifOffers'),
                desc: t('settings.notifOffersDesc'),
              },
            ]
          ).map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
            >
              <div>
                <p className="text-sm font-medium text-foreground">{item.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifPrefs[item.key]}
                onClick={() => updateNotifPref(item.key)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                  notifPrefs[item.key] ? 'bg-primary' : 'bg-muted'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                    notifPrefs[item.key] ? 'translate-x-6' : 'translate-x-1'
                  )}
                />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setSettingsModal(null)}
            className="w-full h-9 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors mt-2"
          >
            {t('settings.close')}
          </button>
        </div>
      </Modal>

      <Modal
        open={settingsModal === 'help'}
        onClose={() => setSettingsModal(null)}
        title={t('settings.help')}
      >
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>{t('settings.helpDesc')}</p>
          <div className="rounded-lg bg-secondary p-3 space-y-1 text-foreground">
            <p className="text-xs font-medium">Email: {t('settings.helpEmail')}</p>
            <p className="text-xs font-medium">Phone: {t('settings.helpPhone')}</p>
          </div>
          <button
            type="button"
            onClick={() => setSettingsModal(null)}
            className="w-full h-9 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            {t('settings.close')}
          </button>
        </div>
      </Modal>

      <Modal
        open={settingsModal === 'privacy'}
        onClose={() => setSettingsModal(null)}
        title={t('settings.privacy')}
      >
        <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <p>{t('settings.privacyBody')}</p>
          <button
            type="button"
            onClick={() => setSettingsModal(null)}
            className="w-full h-9 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            {t('settings.close')}
          </button>
        </div>
      </Modal>

      <Modal
        open={settingsModal === 'terms'}
        onClose={() => setSettingsModal(null)}
        title={t('settings.terms')}
      >
        <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <p>{t('settings.termsBody')}</p>
          <button
            type="button"
            onClick={() => setSettingsModal(null)}
            className="w-full h-9 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            {t('settings.close')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
