import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '@/context/AppContext';

type AuthMode = 'register' | 'login';

export function AuthPage() {
  const { t } = useTranslation();
  const { login, register, resendVerification, emailVerificationRequired } = useApp();
  const [mode, setMode] = useState<AuthMode>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setNotice('');
    setError('');
    try {
      if (mode === 'register') {
        const verificationRequired = await register({ name, email, password });
        if (verificationRequired) {
          setNotice(`${t('auth.checkInbox')} ${t('auth.accountPending')}`);
        }
        setPassword('');
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setNotice('');
    setError('');
    try {
      await resendVerification(email);
      setNotice(t('auth.verificationSent'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setResending(false);
    }
  };

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setNotice('');
    setError('');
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

        <h2 className="text-lg font-bold text-foreground">
          {mode === 'register' ? t('auth.createAccountTitle') : t('auth.signInTitle')}
        </h2>
        <p className="text-xs text-muted-foreground mt-1 mb-5">
          {mode === 'register'
            ? t(
                emailVerificationRequired
                  ? 'auth.createAccountSubtitle'
                  : 'auth.createAccountNoVerificationSubtitle'
              )
            : t(
                emailVerificationRequired
                  ? 'auth.signInSubtitle'
                  : 'auth.signInNoVerificationSubtitle'
              )}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="text-xs font-medium text-foreground block mb-1">
                {t('auth.nameLabel')}
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                maxLength={80}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full h-10 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          )}
          <div>
            <label htmlFor="auth-email" className="text-xs font-medium text-foreground block mb-1">
              {t('auth.emailLabel')}
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full h-10 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="text-xs font-medium text-foreground block mb-1">
              {t('auth.passwordLabel')}
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              minLength={12}
              maxLength={128}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full h-10 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
            {mode === 'register' && (
              <p className="mt-1 text-[11px] text-muted-foreground">{t('auth.passwordHint')}</p>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-md bg-secondary px-3 py-2 text-xs text-foreground">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary/90 shadow transition-colors disabled:opacity-60"
          >
            {submitting
              ? t('auth.pleaseWait')
              : mode === 'register'
                ? t('auth.createAccountBtn')
                : t('auth.signInBtn')}
          </button>
        </form>

        <div className="mt-4 flex flex-col items-center gap-2">
          {mode === 'login' && emailVerificationRequired && (
            <button
              type="button"
              disabled={resending || !email}
              onClick={handleResend}
              className="text-xs font-medium text-primary hover:underline disabled:opacity-50"
            >
              {resending ? t('auth.sending') : t('auth.resendVerification')}
            </button>
          )}
          <p className="text-xs text-muted-foreground">
            {mode === 'register' ? t('auth.alreadyHaveAccount') : t('auth.newAccount')}{' '}
            <button
              type="button"
              onClick={() => changeMode(mode === 'register' ? 'login' : 'register')}
              className="font-semibold text-primary hover:underline"
            >
              {mode === 'register' ? t('auth.signInLink') : t('auth.createAccountLink')}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
