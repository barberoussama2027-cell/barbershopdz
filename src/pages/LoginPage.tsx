import React, { useState } from 'react';
import { Lock, EnvelopeSimple, Translate, Key, UserCheck, X } from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSalonData } from '../context/SalonDataContext';
import { BarberLogo } from '../components/BarberLogo';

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

  const [rememberMe, setRememberMe] = useState(() => {
    return localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
  });

  const [email, setEmail] = useState(() => {
    return localStorage.getItem(SAVED_EMAIL_KEY) || '';
  });

  const [password, setPassword] = useState('');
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

  const removeSavedAccount = (accEmail: string, e: React.MouseEvent) => {
    e.stopPropagation();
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
    <div className="min-h-screen bg-transparent text-ink flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-end">
          <button
            onClick={toggleLanguage}
            className="lux-btn-secondary flex items-center gap-2 px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Translate weight="regular" className="w-4 h-4 text-brass" />
            <span>{language === 'fr' ? 'العربية' : 'Français'}</span>
          </button>
        </div>

        <div className="surface-card lux-card lux-page rounded-3xl border border-line p-6 sm:p-8">
          <div className="flex flex-col items-center text-center mb-8">
            <BarberLogo size="lg" animated className="mb-4" />
            <h1 className="font-display lux-wordmark text-3xl font-extrabold text-ink tracking-tight">
              {salonSettings.salon_name || 'Oussama Barber'}
            </h1>
            <div className="lux-rule w-20 my-2.5" />
            <p className="text-xs uppercase tracking-[0.2em] text-brass font-semibold">
              {t('auth.loginTitle')}
            </p>
            <p className="text-sm text-ink-3 mt-2">{t('auth.loginSubtitle')}</p>
          </div>

          {savedAccounts.length > 0 && (
            <div className="mb-5 p-3 rounded-2xl bg-surface border border-line space-y-2">
              <p className="text-[11px] font-semibold text-ink-3">
                {t('auth.savedAccounts')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {savedAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => setEmail(acc.email)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer border ${
                      email.toLowerCase() === acc.email.toLowerCase()
                        ? 'bg-surface text-brass border-line-strong'
                        : 'bg-surface-2 text-ink-2 border-line hover:border-line-strong'
                    }`}
                  >
                    <UserCheck weight="fill" className="w-3.5 h-3.5 text-brass shrink-0" />
                    <span className="truncate max-w-[170px]">{acc.email}</span>
                    <span
                      onClick={(e) => removeSavedAccount(acc.email, e)}
                      title={t('auth.removeAccount')}
                      className="p-0.5 rounded hover:bg-surface text-ink-3 hover:text-danger ms-1 cursor-pointer"
                    >
                      <X weight="bold" className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink-2 mb-1.5">
                {t('auth.email')}
              </label>
              <div className="relative">
                <EnvelopeSimple weight="regular" className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nom@salon.dz"
                  className="w-full bg-surface border border-line focus:border-brass rounded-xl ps-10 pe-4 py-3 text-sm text-ink placeholder:text-ink-3 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-2 mb-1.5">
                {t('auth.password')}
              </label>
              <div className="relative">
                <Lock weight="regular" className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-surface border border-line focus:border-brass rounded-xl ps-10 pe-4 py-3 text-sm text-ink placeholder:text-ink-3 outline-none transition"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-surface border border-line hover:border-brass/50 transition">
              <label className="flex items-center justify-between cursor-pointer select-none">
                <span className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <span className="w-2 h-2 rounded-full bg-brass" />
                  {t('auth.rememberMe')}
                </span>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded accent-brass cursor-pointer"
                />
              </label>
            </div>

            {errorKey && (
              <div className="rounded-xl bg-danger-soft border border-danger-line px-4 py-2.5 text-xs text-danger">
                {t(errorKey)}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="lux-btn w-full py-3.5 rounded-xl bg-brass hover:bg-brass-hover text-brass-ink font-bold text-sm disabled:opacity-60 cursor-pointer"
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
                  className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-surface hover:bg-surface border border-line-strong text-sm text-brass font-medium transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <UserCheck weight="fill" className="w-4 h-4 text-brass" />
                    {t('auth.demoGerant')}
                  </span>
                  <span className="text-xs text-brass/80">gerant@barbershop.dz</span>
                </button>
                <button
                  type="button"
                  onClick={() => signInDemo('demo-coiffeur-1')}
                  className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-surface hover:bg-surface border border-line text-sm text-ink font-medium transition cursor-pointer"
                >
                  <span>{t('auth.demoCoiffeur1')}</span>
                  <span className="text-xs text-ink-3">55%</span>
                </button>
                <button
                  type="button"
                  onClick={() => signInDemo('demo-coiffeur-2')}
                  className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-surface hover:bg-surface border border-line text-sm text-ink font-medium transition cursor-pointer"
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
