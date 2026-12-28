import React, { useCallback, useState } from 'react';
import RippleGrid from './RippleGrid';
import {
  SquaresFour,
  Users,
  Receipt,
  GearSix,
  SignOut,
  Translate,
  Warning,
  Scissors,
  CreditCard,
  CalendarBlank,
  List,
  X,
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSalonData } from '../context/SalonDataContext';
import { BarberLogo } from './BarberLogo';
import { AppInstallButton } from './AppInstallButton';
import { AppointmentReminderBanner } from './AppointmentReminderBanner';
import { useConfirm } from './ConfirmProvider';
import { useEscapeKey } from '../hooks/useEscapeKey';

export type ManagerTab =
  | 'dashboard'
  | 'barbers'
  | 'expenses'
  | 'credits'
  | 'appointments'
  | 'settings'
  | 'caisse';

interface LayoutProps {
  activeTab?: ManagerTab;
  onTabChange?: (tab: ManagerTab) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeTab, onTabChange, children }) => {
  const { profile, signOut, isDemoMode } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const { salonSettings, loadError, reloadAll } = useSalonData();
  const confirm = useConfirm();

  const isGerant = profile?.role === 'gerant';
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  useEscapeKey(moreOpen, closeMore);

  const handleSignOut = useCallback(async () => {
    const accepted = await confirm({
      message: t('auth.signOutConfirm'),
      confirmLabel: t('auth.signOut'),
      tone: 'danger',
    });
    if (accepted) {
      await signOut();
    }
  }, [confirm, signOut, t]);

  const navItems: { id: ManagerTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: <SquaresFour weight="regular" className="w-5 h-5" /> },
    { id: 'caisse', label: t('nav.caisse'), icon: <Scissors weight="regular" className="w-5 h-5" /> },
    { id: 'appointments', label: t('nav.appointments'), icon: <CalendarBlank weight="regular" className="w-5 h-5" /> },
    { id: 'barbers', label: t('nav.barbers'), icon: <Users weight="regular" className="w-5 h-5" /> },
    { id: 'expenses', label: t('nav.expenses'), icon: <Receipt weight="regular" className="w-5 h-5" /> },
    { id: 'credits', label: t('nav.credits'), icon: <CreditCard weight="regular" className="w-5 h-5" /> },
    { id: 'settings', label: t('nav.settings'), icon: <GearSix weight="regular" className="w-5 h-5" /> },
  ];

  const primaryIds: ManagerTab[] = ['dashboard', 'caisse', 'appointments'];
  const mobilePrimaryItems = navItems.filter((item) => primaryIds.includes(item.id));
  const mobileMoreItems = navItems.filter((item) => !primaryIds.includes(item.id));
  const isMoreActive = activeTab ? !primaryIds.includes(activeTab) : false;

  const handleSelectMobileTab = (id: ManagerTab) => {
    onTabChange?.(id);
    setMoreOpen(false);
  };

  return (
    <div className="lux-app-shell min-h-screen bg-canvas text-ink flex flex-col relative isolate">
      <div className="lux-app-backdrop" aria-hidden="true">
        <RippleGrid
          color="#e7c88f"
          variant="lines"
          cellSize={46}
          lineWidth={1}
          glow={0.24}
          rippleStrength={0.26}
          rippleSpeed={0.34}
          rippleSize={1}
          autoRipple="none"
          rippleInterval={6}
          tilt={54}
          rotation={0}
          mouseInteraction={false}
          clickRipple={false}
          intro
          fade={0.72}
          opacity={0.32}
          lightMode={false}
          dpr={1}
        />
      </div>
      {isDemoMode && (
        <div className="relative z-10 bg-surface-2 border-b border-line px-4 py-2 text-xs sm:text-sm text-warning flex items-center justify-center gap-2 text-center">
          <Warning weight="fill" className="w-4 h-4 shrink-0 text-warning" />
          <span>{t('app.demoBanner')}</span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="relative z-10 bg-danger-soft border-b border-danger-line px-4 py-2 text-xs sm:text-sm text-danger flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center"
        >
          <Warning weight="fill" className="w-4 h-4 shrink-0" />
          <span>{t('app.loadError')}</span>
          <button
            type="button"
            onClick={() => void reloadAll()}
            className="underline font-bold cursor-pointer"
          >
            {t('app.retry')}
          </button>
        </div>
      )}

      <div className="relative z-10 flex flex-1 min-h-0">
        {/* Barre latérale bureau et tablette (gérant) */}
        {isGerant && onTabChange && (
          <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col shrink-0 border-e border-line bg-surface">
            <div className="p-5 lg:p-6 border-b border-line flex items-center gap-3.5">
              <BarberLogo size="md" />
              <div className="min-w-0">
                <h1 className="font-display font-bold text-base lg:text-lg text-ink truncate">
                  {salonSettings.salon_name}
                </h1>
                <p className="text-xs text-brass font-semibold">
                  {t('roles.gerant')}
                </p>
              </div>
            </div>

            <nav className="flex-1 p-3.5 lg:p-4 space-y-1">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`lux-nav-item w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-brass text-brass-ink font-semibold shadow-accent'
                        : 'text-ink-2 hover:text-ink hover:bg-surface-2'
                    }`}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3.5 lg:p-4 border-t border-line space-y-3">
              <div className="px-3 py-2.5 rounded-xl bg-surface-2 border border-line">
                <p className="text-sm font-semibold text-ink truncate">{profile?.full_name}</p>
                <p className="text-xs text-ink-2 truncate">{profile?.email}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={toggleLanguage}
                  className="lux-btn-secondary flex-1 flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <Translate weight="regular" className="w-4 h-4 text-brass" />
                  <span>{language === 'fr' ? 'العربية' : 'Français'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title={t('auth.signOut')}
                  aria-label={t('auth.signOut')}
                  className="lux-btn-danger px-3 py-2.5 cursor-pointer"
                >
                  <SignOut weight="regular" className="w-4 h-4" />
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* Main column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar (Mobile pour Gérant, ou Permanent pour Coiffeur) */}
          <header
            className={`sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3 ${
              isGerant ? 'md:hidden' : ''
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <BarberLogo size="sm" />
              <div className="min-w-0">
                <h1 className="font-display font-bold text-sm sm:text-base text-ink truncate">
                  {salonSettings.salon_name}
                </h1>
                <p className="text-xs text-ink-2 truncate">
                  {profile?.full_name} •{' '}
                  {profile?.station_name || t(`roles.${profile?.role ?? 'coiffeur'}`)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <AppInstallButton />
              <button
                type="button"
                onClick={toggleLanguage}
                className="lux-btn-secondary flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <Translate weight="regular" className="w-4 h-4 text-brass" />
                <span>{language === 'fr' ? 'العربية' : 'FR'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label={t('auth.signOut')}
                className="lux-btn-danger flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <SignOut weight="regular" className="w-4 h-4" />
                <span className="hidden sm:inline">{t('auth.signOut')}</span>
              </button>
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl 2xl:max-w-[1600px] w-full mx-auto">
            {isGerant && activeTab !== 'dashboard' && <AppointmentReminderBanner />}
            {children}
          </main>
        </div>
      </div>

      {/* Bottom Navigation Mobile — 4 fixed items, zero horizontal scroll */}
      {isGerant && onTabChange && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-4 gap-1">
          {mobilePrimaryItems.map((item) => {
            const active = activeTab === item.id && !moreOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectMobileTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`lux-nav-item flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-xs font-semibold cursor-pointer ${
                  active ? 'text-brass bg-brass/10' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="w-5 h-[2px] rounded-full bg-brass absolute -top-1.5 left-1/2 -translate-x-1/2"
                  />
                )}
                {item.icon}
                <span className="leading-tight text-center">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            aria-controls="mobile-more-drawer"
            className={`lux-nav-item flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-xs font-semibold cursor-pointer ${
              moreOpen || isMoreActive
                ? 'text-brass bg-brass/10'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            {(moreOpen || isMoreActive) && (
              <span
                aria-hidden="true"
                className="w-5 h-[2px] rounded-full bg-brass absolute -top-1.5 left-1/2 -translate-x-1/2"
              />
            )}
            <List weight={moreOpen || isMoreActive ? 'bold' : 'regular'} className="w-5 h-5" />
            <span className="leading-tight text-center">{language === 'ar' ? 'المزيد' : 'Plus'}</span>
          </button>
        </nav>
      )}

      {/* Mobile Bottom Sheet Drawer ("Plus") */}
      {isGerant && onTabChange && moreOpen && (
        <div
          className="md:hidden lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end"
          onClick={closeMore}
        >
          <div
            id="mobile-more-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={language === 'ar' ? 'المزيد' : 'Plus'}
            className="lux-modal-panel w-full rounded-t-modal bg-surface-2 border-t border-line px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-line-strong mx-auto" />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BarberLogo size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">
                    {profile?.full_name}
                  </p>
                  <p className="text-xs text-ink-2 truncate">{profile?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeMore}
                className="lux-btn-secondary p-2 text-ink-2 cursor-pointer"
                aria-label={t('app.close')}
              >
                <X weight="bold" className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {mobileMoreItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMobileTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`lux-card lux-card-tap flex items-center gap-3 p-3.5 rounded-xl border text-start cursor-pointer ${
                      active
                        ? 'bg-brass/10 border-brass/60 text-brass-hover'
                        : 'bg-surface border-line text-ink'
                    }`}
                  >
                    <span className={active ? 'text-brass-hover' : 'text-ink-2'}>
                      {item.icon}
                    </span>
                    <span className="text-sm font-semibold truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2.5 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => {
                  toggleLanguage();
                  setMoreOpen(false);
                }}
                className="lux-btn-secondary flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold cursor-pointer"
              >
                <Translate weight="regular" className="w-4 h-4 text-brass" />
                <span>{language === 'fr' ? 'العربية' : 'Français'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="lux-btn-danger flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold cursor-pointer"
              >
                <SignOut weight="regular" className="w-4 h-4" />
                <span>{t('auth.signOut')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
