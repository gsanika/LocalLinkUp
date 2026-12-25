import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '@/context/AppContext';

export function AuthPage() {
  const { t } = useTranslation();
  const { login } = useApp();
  const [name, setName] = useState('Sanika Galgunde');
  const [email, setEmail] = useState('galgundesanika@gmail.com');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login({ name, email });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background font-inter flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card card-shadow p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 rounded-lg bg-accent flex items-center justify-center text-white text-sm font-bold">
            L
          </div>
          <div>
            <h1 className="font-bold text-base text-foreground">{t('brandMobile')}</h1>
            <p className="text-xs text-muted-foreground">{t('brandSubtitle')}</p>
          </div>
        </div>

        <h2 className="text-lg font-bold text-foreground">{t('auth.welcome')}</h2>
        <p className="text-xs text-muted-foreground mt-1 mb-5">{t('auth.subtitle')}</p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              {t('auth.nameLabel')}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              {t('auth.emailLabel')}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-9 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary/90 shadow transition-colors disabled:opacity-60"
          >
            {t('auth.signInBtn')}
          </button>
        </form>

        <button
          type="button"
          onClick={() => login({ name: 'Sanika Galgunde', email: 'galgundesanika@gmail.com' })}
          className="w-full h-9 mt-3 rounded-md border border-input text-xs font-medium text-foreground hover:bg-muted transition-colors"
        >
          {t('auth.demoBtn')}
        </button>
      </div>
    </div>
  );
}
