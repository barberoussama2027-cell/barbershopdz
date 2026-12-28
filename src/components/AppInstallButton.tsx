import { useEffect, useRef, useState } from 'react';
import { DownloadSimple, X } from '@phosphor-icons/react';
import { useLanguage } from '../context/LanguageContext';

interface DeferredInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const INSTALL_ACK_KEY = 'oussama-barber-install-complete';

const isRunningAsInstalledApp = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const wasInstallConfirmed = () => {
  try {
    return window.localStorage.getItem(INSTALL_ACK_KEY) === 'yes';
  } catch {
    return false;
  }
};

export const AppInstallButton: React.FC = () => {
  const { language } = useLanguage();
  const isArabic = language === 'ar';
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInstalled, setIsInstalled] = useState(
    () => typeof window !== 'undefined' && (isRunningAsInstalledApp() || wasInstallConfirmed()),
  );
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const userAgent = navigator.userAgent;
    const isAppleTouchDevice =
      /iPhone|iPad|iPod/i.test(userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(userAgent);
    const displayMode = window.matchMedia('(display-mode: standalone)');

    setIsIOS(isAppleTouchDevice);
    setIsAndroid(android);
    setIsInstalled(isRunningAsInstalledApp() || wasInstallConfirmed());

    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
    };
    const markInstalled = () => {
      setIsInstalled(true);
      try {
        window.localStorage.setItem(INSTALL_ACK_KEY, 'yes');
      } catch {
        // Standalone mode detection still hides the button when storage is unavailable.
      }
    };
    const handleDisplayModeChange = () => {
      if (isRunningAsInstalledApp()) markInstalled();
    };

    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    window.addEventListener('appinstalled', markInstalled);
    displayMode.addEventListener('change', handleDisplayModeChange);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('appinstalled', markInstalled);
      displayMode.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const closeDialog = () => {
    setIsOpen(false);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  const handleClick = async () => {
    if (!installPrompt) {
      setIsOpen(true);
      return;
    }

    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (choice.outcome === 'accepted') {
      setIsInstalled(true);
      try {
        window.localStorage.setItem(INSTALL_ACK_KEY, 'yes');
      } catch {
        // The appinstalled event can still update the current page.
      }
    }
  };

  const confirmManualInstall = () => {
    setIsInstalled(true);
    try {
      window.localStorage.setItem(INSTALL_ACK_KEY, 'yes');
    } catch {
      // The button still disappears for the current page.
    }
    setIsOpen(false);
  };

  if (isInstalled || (!isIOS && !isAndroid && !installPrompt)) return null;

  const title = isIOS
    ? isArabic
      ? 'أضف Oussama Barber إلى الشاشة الرئيسية'
      : 'Ajouter Oussama Barber à l’écran d’accueil'
    : isArabic
      ? 'ثبّت Oussama Barber على هاتفك'
      : 'Installer Oussama Barber sur Android';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => void handleClick()}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="lux-btn-secondary inline-flex min-h-11 items-center justify-center gap-2 px-3 sm:px-3.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
      >
        <DownloadSimple weight="bold" className="h-4 w-4 shrink-0 text-brass" aria-hidden="true" />
        <span>{isArabic ? 'أضف إلى الشاشة الرئيسية' : 'Ajouter à l’écran d’accueil'}</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center p-3 sm:items-center sm:p-6">
          <button
            type="button"
            onClick={closeDialog}
            aria-label={isArabic ? 'إغلاق التعليمات' : 'Fermer les instructions'}
            className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-sm"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-install-title"
            dir={isArabic ? 'rtl' : 'ltr'}
            className="relative z-10 w-full max-w-sm rounded-t-modal border border-line bg-surface-2 p-5 shadow-2xl sm:rounded-modal sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-brass">
                  {isArabic ? 'تثبيت التطبيق' : isIOS ? 'Installation iPhone' : 'Installation Android'}
                </p>
                <h2 id="app-install-title" className="mt-1 font-display text-xl font-bold text-ink">
                  {title}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={closeDialog}
                aria-label={isArabic ? 'Ø¥ØºÙ„Ø§Ù‚' : 'Fermer'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
              >
                <X weight="bold" className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-ink-2">
                <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">1</span><span>{isArabic ? 'افتح هذه الصفحة في Safari، ثم اضغط على زر المشاركة.' : 'Ouvre cette page dans Safari, puis touche le bouton Partager.'}</span></li>
                <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">2</span><span>{isArabic ? 'اختر «إضافة إلى الشاشة الرئيسية» من القائمة.' : 'Choisis « Sur l’écran d’accueil » dans le menu.'}</span></li>
                <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">3</span><span>{isArabic ? 'فعّل «فتح كتطبيق» إذا ظهر الخيار، ثم اضغط «إضافة».' : 'Active « Ouvrir comme app » si l’option apparaît, puis touche « Ajouter ».'}</span></li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-ink-2">
                <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">1</span><span>{isArabic ? 'في Chrome، اضغط على القائمة ⋮ أعلى اليمين.' : 'Dans Chrome, touche le menu ⋮ en haut à droite.'}</span></li>
                <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">2</span><span>{isArabic ? 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».' : 'Choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».'}</span></li>
                <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">3</span><span>{isArabic ? 'أكد التثبيت. ستظهر أيقونة Oussama Barber على الشاشة الرئيسية.' : 'Confirme l’installation. L’icône Oussama Barber apparaîtra sur l’écran d’accueil.'}</span></li>
              </ol>
            )}
            <button
              type="button"
              onClick={confirmManualInstall}
              className="lux-btn-primary mt-5 flex min-h-11 w-full items-center justify-center px-4 text-sm font-bold cursor-pointer"
            >
              {isArabic ? 'تم التثبيت، أخفِ هذا الزر' : 'C’est installé, masquer ce bouton'}
            </button>
          </section>
        </div>
      )}
    </>
  );
};
