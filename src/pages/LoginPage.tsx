import React, { useRef, useState } from 'react';
import {
  Lock,
  EnvelopeSimple,
  Translate,
  Key,
  UserCheck,
  X,
  Eye,
  EyeSlash,
  Warning,
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSalonData } from '../context/SalonDataContext';
import { BarberLogo } from '../components/BarberLogo';
import { LoginBackdrop } from '../components/LoginBackdrop';
import { AppInstallButton } from '../components/AppInstallButton';
import ShinyText from '../components/ShinyText';

interface SavedAccount {
  email: string;
  lastUsed: number;
}

const REMEMBER_ME_KEY = 'barbershopdz_remember_me';
const SAVED_EMAIL_KEY = 'barbershopdz_saved_email';
const SAVED_ACCOUNTS_KEY = 'barbershopdz_saved_accounts';

export const LoginPage: React.FC = () => {
  const { signIn, signInDemo, isDemoMode } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const { salonSettings } = useSalonData();

  const passwordRef = useRef<HTMLInputElement>(null);

  const [rememberMe, setRememberMe] = useState(() => {
    return localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
  });

  const [email, setEmail] = useState(() => {
    return localStorage.getItem(SAVED_EMAIL_KEY) || '';
  });

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
      return raw ? (JSON.parse(raw) as SavedAccount[]) : [];
    } catch {
      return [];
    }
  });

  const selectSavedAccount = (accEmail: string) => {
    setEmail(accEmail);
    setErrorKey(null);
    setPassword('');
    passwordRef.current?.focus();
  };

  const removeSavedAccount = (accEmail: string) => {
    const updated = savedAccounts.filter(
      (a) => a.email.toLowerCase() !== accEmail.toLowerCase()
    );
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
    setSavedAccounts(updated);
    if (email.toLowerCase() === accEmail.toLowerCase()) {
      localStorage.removeItem(SAVED_EMAIL_KEY);
      setEmail('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorKey(null);
    setSubmitting(true);
    const { error } = await signIn(email, password);
    setSubmitting(false);

    if (error) {
      setErrorKey(error);
    } else {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_ME_KEY, 'true');
        localStorage.setItem(SAVED_EMAIL_KEY, email.trim());
        const updated = [
          { email: email.trim(), lastUsed: Date.now() },
          ...savedAccounts.filter(
            (a) => a.email.toLowerCase() !== email.trim().toLowerCase()
          ),
        ].slice(0, 4);
        localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
        setSavedAccounts(updated);
      } else {
        localStorage.setItem(REMEMBER_ME_KEY, 'false');
        localStorage.removeItem(SAVED_EMAIL_KEY);
      }
    }
  };

  return (
    <div className="login-shell relative isolate min-h-screen overflow-x-hidden overflow-y-auto bg-transparent text-ink flex flex-col items-center px-4 py-5 sm:px-6 sm:py-6">
      {/* Fond atelier discret, cohérent avec l'application */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute -top-48 -end-32 w-[680px] h-[680px] rounded-full bg-brass/[0.07] blur-3xl" />
        <div className="absolute -bottom-56 -start-32 w-[560px] h-[560px] rounded-full bg-danger/[0.05] blur-3xl" />
        <div className="atelier-stripes absolute end-0 top-0 h-full w-[64px] opacity-[0.07]" />
      </div>
      <LoginBackdrop />

      <div className="relative z-10 my-auto w-full max-w-md space-y-3 sm:space-y-4">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={language === 'fr' ? 'Switch to Arabic' : 'Passer en français'}
            className="lux-btn-secondary flex min-h-11 items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Translate weight="regular" className="w-4 h-4 text-brass" />
            <span>{language === 'fr' ? 'العربية' : 'Français'}</span>
          </button>
        </div>

        <div className="surface-card atelier-login-card lux-card lux-page rounded-modal border p-5 sm:p-8">
          <div className="flex flex-col items-center text-center mb-6 sm:mb-7">
            <BarberLogo size="lg" animated className="mb-3 sm:mb-4" />
            <h1 className="font-display lux-wordmark max-w-full break-words text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              <ShinyText
                color="#f7f1e8"
                shineColor="#d8b875"
                speed={1.8}
                delay={0.15}
                shineWidth={24}
                softness={0.88}
                glow={0.06}
                trigger="view"
                direction="right"
              >
                {salonSettings.salon_name || 'Oussama Barber'}
              </ShinyText>
            </h1>
            <div className="lux-rule w-20 my-2.5" />
            <p className="text-sm text-brass font-semibold">
              {t('auth.loginTitle')}
            </p>
            <p className="text-sm text-ink-3 mt-1.5">{t('auth.loginSubtitle')}</p>
          </div>

          <div className="mb-5 flex justify-center">
            <AppInstallButton />
          </div>

          {savedAccounts.length > 0 && (
            <div className="mb-5 pb-4 border-b border-line space-y-2.5">
              <p className="text-xs font-medium text-ink-3">
                {t('auth.savedAccounts')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {savedAccounts.map((acc) => {
                  const selected = email.toLowerCase() === acc.email.toLowerCase();
                  return (
                    <div
                      key={acc.email}
                      className={`inline-flex items-center overflow-hidden rounded-control border transition ${
                        selected
                          ? 'bg-surface-2 border-brass/60'
                          : 'bg-surface-2 border-line hover:border-line-strong'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectSavedAccount(acc.email)}
                        aria-pressed={selected}
                        className={`inline-flex items-center gap-1.5 ps-3 pe-1.5 py-1.5 text-xs font-medium cursor-pointer transition ${
                          selected ? 'text-brass' : 'text-ink-2 hover:text-ink'
                        }`}
                      >
                        <UserCheck
                          weight={selected ? 'fill' : 'regular'}
                          className="w-3.5 h-3.5 text-brass shrink-0"
                        />
                        <span className="truncate max-w-[170px]">{acc.email}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedAccount(acc.email)}
                        aria-label={`${t('auth.removeAccount')} : ${acc.email}`}
                        title={t('auth.removeAccount')}
                        className="me-1 flex min-h-9 min-w-9 items-center justify-center rounded-lg text-ink-3 hover:bg-surface hover:text-danger transition cursor-pointer"
                      >
                        <X weight="bold" className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-ink-2 mb-1.5"
              >
                {t('auth.email')}
              </label>
              <div className="relative">
                <EnvelopeSimple
                  weight="regular"
                  className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nom@salon.dz"
                  aria-invalid={errorKey ? true : undefined}
                  aria-describedby={errorKey ? 'login-error' : undefined}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control ps-10 pe-4 py-3 text-base sm:text-sm text-ink placeholder:text-ink-3 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-ink-2 mb-1.5"
              >
                {t('auth.password')}
              </label>
              <div className="relative">
                <Lock
                  weight="regular"
                  className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                />
                <input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  aria-invalid={errorKey ? true : undefined}
                  aria-describedby={errorKey ? 'login-error' : undefined}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control ps-10 pe-12 py-3 text-base sm:text-sm text-ink placeholder:text-ink-3 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  aria-pressed={showPassword}
                  title={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  className="absolute top-1/2 -translate-y-1/2 end-2 p-2 rounded-lg text-ink-3 hover:text-ink hover:bg-surface-2 transition cursor-pointer"
                >
                  {showPassword ? (
                    <EyeSlash weight="regular" className="w-4 h-4" />
                  ) : (
                    <Eye weight="regular" className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex min-h-10 items-center justify-between gap-3 py-1 cursor-pointer select-none">
              <span className="text-xs font-medium text-ink-2">
                {t('auth.rememberMe')}
              </span>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded accent-brass cursor-pointer shrink-0"
              />
            </label>

            {errorKey && (
              <div
                id="login-error"
                role="alert"
                className="flex items-start gap-2 rounded-control bg-danger-soft border border-danger-line px-3.5 py-2.5 text-xs font-medium text-danger"
              >
                <Warning weight="fill" className="w-4 h-4 shrink-0 mt-px" />
                <span>{t(errorKey)}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="lux-btn w-full py-3.5 bg-brass hover:bg-brass-hover text-brass-ink font-bold text-sm disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? t('auth.signingIn') : t('auth.signIn')}
            </button>
          </form>

          {isDemoMode && (
            <div className="mt-7 pt-6 border-t border-line space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-brass">
                <Key weight="regular" className="w-4 h-4" />
                <span>{t('auth.demoQuickLogin')}</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => signInDemo('demo-gerant-1')}
                  className="flex flex-col items-start gap-1 px-4 py-2.5 rounded-control bg-surface hover:bg-surface-2 border border-line-strong hover:border-brass/60 text-sm text-ink font-semibold transition cursor-pointer sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex items-center gap-2">
                    <UserCheck weight="fill" className="w-4 h-4 text-brass" />
                    {t('auth.demoGerant')}
                  </span>
                  <span className="max-w-full break-all text-xs font-normal text-ink-3 sm:truncate">
                    gerant@barbershop.dz
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => signInDemo('demo-coiffeur-1')}
                  className="flex flex-col items-start gap-1 px-4 py-2.5 rounded-control bg-surface hover:bg-surface-2 border border-line hover:border-brass/50 text-sm text-ink font-medium transition cursor-pointer sm:flex-row sm:items-center sm:justify-between"
                >
                  <span>{t('auth.demoCoiffeur1')}</span>
                  <span className="text-xs text-ink-3">55%</span>
                </button>
                <button
                  type="button"
                  onClick={() => signInDemo('demo-coiffeur-2')}
                  className="flex flex-col items-start gap-1 px-4 py-2.5 rounded-control bg-surface hover:bg-surface-2 border border-line hover:border-brass/50 text-sm text-ink font-medium transition cursor-pointer sm:flex-row sm:items-center sm:justify-between"
                >
                  <span>{t('auth.demoCoiffeur2')}</span>
                  <span className="text-xs text-ink-3">50%</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
