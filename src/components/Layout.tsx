import React, { useState } from 'react';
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
import { AppointmentReminderBanner } from './AppointmentReminderBanner';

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
  const { salonSettings } = useSalonData();

  const isGerant = profile?.role === 'gerant';
  const [moreOpen, setMoreOpen] = useState(false);

  const navItems: { id: ManagerTab; label: string; icon: (active: boolean) => React.ReactNode }[] = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: (a) => <SquaresFour weight={a ? 'fill' : 'regular'} className="w-5 h-5" /> },
    { id: 'caisse', label: t('nav.caisse'), icon: (a) => <Scissors weight={a ? 'fill' : 'regular'} className="w-5 h-5" /> },
    { id: 'appointments', label: t('nav.appointments'), icon: (a) => <CalendarBlank weight={a ? 'fill' : 'regular'} className="w-5 h-5" /> },
    { id: 'barbers', label: t('nav.barbers'), icon: (a) => <Users weight={a ? 'fill' : 'regular'} className="w-5 h-5" /> },
    { id: 'expenses', label: t('nav.expenses'), icon: (a) => <Receipt weight={a ? 'fill' : 'regular'} className="w-5 h-5" /> },
    { id: 'credits', label: t('nav.credits'), icon: (a) => <CreditCard weight={a ? 'fill' : 'regular'} className="w-5 h-5" /> },
    { id: 'settings', label: t('nav.settings'), icon: (a) => <GearSix weight={a ? 'fill' : 'regular'} className="w-5 h-5" /> },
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
    <div className="min-h-screen bg-[#0F1117] text-[#F8FAFC] flex flex-col relative">
      {/* Lignes de Coupe / Courbes Topographiques animées en arrière-plan */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <svg
          className="bg-curves-a absolute -top-24 -right-24 w-[1150px] h-[850px] opacity-[0.14]"
          viewBox="0 0 1200 900"
          fill="none"
        >
          <path d="M-100 180 C 260 60, 560 320, 920 140 S 1300 180, 1400 80" stroke="#3B82F6" strokeWidth="1.2" />
          <path d="M-100 230 C 270 110, 570 370, 930 190 S 1310 230, 1410 130" stroke="#3B82F6" strokeWidth="1" opacity="0.7" />
          <path d="M-100 280 C 280 160, 580 420, 940 240 S 1320 280, 1420 180" stroke="#3B82F6" strokeWidth="0.9" opacity="0.45" />
          <path
            d="M-100 230 C 270 110, 570 370, 930 190 S 1310 230, 1410 130"
            stroke="#60A5FA"
            strokeWidth="1.6"
            strokeLinecap="round"
            className="bg-curve-pulse"
          />
        </svg>

        <svg
          className="bg-curves-b absolute -bottom-32 -left-24 w-[1100px] h-[780px] opacity-[0.11]"
          viewBox="0 0 1200 900"
          fill="none"
        >
          <path d="M-120 620 C 240 500, 520 740, 880 560 S 1260 640, 1420 490" stroke="#10B981" strokeWidth="1.2" />
          <path d="M-120 675 C 250 555, 530 795, 890 615 S 1270 695, 1430 545" stroke="#10B981" strokeWidth="1" opacity="0.65" />
          <path d="M-120 730 C 260 610, 540 850, 900 670 S 1280 750, 1440 600" stroke="#10B981" strokeWidth="0.85" opacity="0.4" />
          <path
            d="M-120 675 C 250 555, 530 795, 890 615 S 1270 695, 1430 545"
            stroke="#34D399"
            strokeWidth="1.6"
            strokeLinecap="round"
            className="bg-curve-pulse"
          />
        </svg>
      </div>

      {isDemoMode && (
        <div className="relative z-10 bg-[#181B23] border-b border-[#262B38] px-4 py-2 text-xs sm:text-sm text-[#FBBF24] flex items-center justify-center gap-2 text-center">
          <Warning weight="fill" className="w-4 h-4 shrink-0 text-[#F59E0B]" />
          <span>{t('app.demoBanner')}</span>
        </div>
      )}

      <div className="relative z-10 flex flex-1 min-h-0">
        {/* Sidebar Desktop & Tablette (Gérant uniquement) — Indigo Sombre Moderne */}
        {isGerant && onTabChange && (
          <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col shrink-0 border-e border-[#262B38] bg-[#13161D]">
            <div className="p-5 lg:p-6 border-b border-[#222733] flex items-center gap-3.5">
              <BarberLogo size="md" />
              <div className="min-w-0">
                <h1 className="font-display font-bold text-base lg:text-lg text-[#F8FAFC] truncate">
                  {salonSettings.salon_name}
                </h1>
                <p className="text-[11px] uppercase tracking-wider text-[#3B82F6] font-semibold">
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
                    onClick={() => onTabChange(item.id)}
                    className={`lux-nav-item w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white font-semibold shadow-sm'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E222D]'
                    }`}
                  >
                    {item.icon(active)}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3.5 lg:p-4 border-t border-[#222733] space-y-3">
              <div className="px-3 py-2.5 rounded-xl bg-[#181B23] border border-[#262B38]">
                <p className="text-sm font-semibold text-[#F8FAFC] truncate">{profile?.full_name}</p>
                <p className="text-xs text-[#94A3B8] truncate">{profile?.email}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={toggleLanguage}
                  className="lux-btn-secondary flex-1 flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <Translate weight="regular" className="w-4 h-4 text-[#3B82F6]" />
                  <span>{language === 'fr' ? 'العربية' : 'Français'}</span>
                </button>
                <button
                  onClick={() => void signOut()}
                  title={t('auth.signOut')}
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
            className={`sticky top-0 z-30 border-b border-[#262B38] bg-[#13161D]/95 backdrop-blur px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3 ${
              isGerant ? 'md:hidden' : ''
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <BarberLogo size="sm" />
              <div className="min-w-0">
                <h1 className="font-display font-bold text-sm sm:text-base text-[#F8FAFC] truncate">
                  {salonSettings.salon_name}
                </h1>
                <p className="text-xs text-[#94A3B8] truncate">
                  {profile?.full_name} •{' '}
                  {profile?.station_name || t(`roles.${profile?.role ?? 'coiffeur'}`)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={toggleLanguage}
                className="lux-btn-secondary flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <Translate weight="regular" className="w-4 h-4 text-[#3B82F6]" />
                <span>{language === 'fr' ? 'العربية' : 'FR'}</span>
              </button>
              <button
                onClick={() => void signOut()}
                className="lux-btn-danger flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <SignOut weight="regular" className="w-4 h-4" />
                <span className="hidden sm:inline">{t('auth.signOut')}</span>
              </button>
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl 2xl:max-w-[1600px] w-full mx-auto">
            {isGerant && <AppointmentReminderBanner />}
            {children}
          </main>
        </div>
      </div>

      {/* Bottom Navigation Mobile — 4 fixed items, zero horizontal scroll */}
      {isGerant && onTabChange && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#13161D] border-t border-[#262B38] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-4 gap-1">
          {mobilePrimaryItems.map((item) => {
            const active = activeTab === item.id && !moreOpen;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectMobileTab(item.id)}
                className={`lux-nav-item flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                  active ? 'text-[#3B82F6] bg-[#182235]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {active && (
                  <span className="w-5 h-[2px] rounded-full bg-[#3B82F6] absolute -top-1.5 left-1/2 -translate-x-1/2" />
                )}
                {item.icon(active)}
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            className={`lux-nav-item flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
              moreOpen || isMoreActive
                ? 'text-[#3B82F6] bg-[#182235]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            {(moreOpen || isMoreActive) && (
              <span className="w-5 h-[2px] rounded-full bg-[#3B82F6] absolute -top-1.5 left-1/2 -translate-x-1/2" />
            )}
            <List weight={moreOpen || isMoreActive ? 'bold' : 'regular'} className="w-5 h-5" />
            <span className="truncate max-w-full">{language === 'ar' ? 'المزيد' : 'Plus'}</span>
          </button>
        </nav>
      )}

      {/* Mobile Bottom Sheet Drawer ("Plus") */}
      {isGerant && onTabChange && moreOpen && (
        <div
          className="md:hidden lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="lux-modal-panel w-full rounded-t-3xl bg-[#181B23] border-t border-[#2D3343] px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#363D4F] mx-auto" />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BarberLogo size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#F8FAFC] truncate">
                    {profile?.full_name}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] truncate">{profile?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="lux-btn-secondary p-2 text-[#94A3B8] cursor-pointer"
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
                    className={`lux-card lux-card-tap flex items-center gap-3 p-3.5 rounded-xl border text-start cursor-pointer ${
                      active
                        ? 'bg-[#182235] border-[#3B82F6]/60 text-[#60A5FA]'
                        : 'bg-[#13161D] border-[#262B38] text-[#F8FAFC]'
                    }`}
                  >
                    <span className={active ? 'text-[#60A5FA]' : 'text-[#94A3B8]'}>
                      {item.icon(active)}
                    </span>
                    <span className="text-sm font-semibold truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2.5 pt-2 border-t border-[#222733]">
              <button
                type="button"
                onClick={() => {
                  toggleLanguage();
                  setMoreOpen(false);
                }}
                className="lux-btn-secondary flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold cursor-pointer"
              >
                <Translate weight="regular" className="w-4 h-4 text-[#3B82F6]" />
                <span>{language === 'fr' ? 'العربية' : 'Français'}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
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
