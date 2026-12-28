import { useEffect, useRef, useState } from 'react';
import { DownloadSimple, X } from '@phosphor-icons/react';
import { useLanguage } from '../context/LanguageContext';

interface DeferredInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const AppInstallButton: React.FC = () => {
  const { language } = useLanguage();
  const isArabic = language === 'ar';
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const platform = navigator.platform;
    const isAppleTouchDevice =
      /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    setIsIOS(isAppleTouchDevice);
    setIsStandalone(standalone);

    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
    };
    const handleInstalled = () => setIsStandalone(true);

    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDialog();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const closeDialog = () => {
    setIsOpen(false);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  const handleClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setIsStandalone(true);
      setInstallPrompt(null);
      return;
    }
    setIsOpen(true);
  };

  if (isStandalone || (!isIOS && !installPrompt)) return null;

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
                  {isArabic ? 'تثبيت التطبيق' : 'Installation iPhone'}
                </p>
                <h2 id="app-install-title" className="mt-1 font-display text-xl font-bold text-ink">
                  {isArabic ? 'أضف أوسامة باربر إلى هاتفك' : 'Ajoute Oussama Barber à ton iPhone'}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={closeDialog}
                aria-label={isArabic ? 'إغلاق' : 'Fermer'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
              >
                <X weight="bold" className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-5 space-y-3 text-sm text-ink-2">
              <li className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">1</span>
                <span>{isArabic ? 'افتح هذه الصفحة في Safari، ثم اضغط على زر المشاركة.' : 'Ouvre cette page dans Safari, puis touche le bouton Partager.'}</span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">2</span>
                <span>{isArabic ? 'اختر «إضافة إلى الشاشة الرئيسية» من القائمة.' : 'Choisis « Sur l’écran d’accueil » dans le menu.'}</span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-xs font-bold text-brass">3</span>
                <span>{isArabic ? 'فعّل «فتح كتطبيق» إذا ظهر الخيار، ثم اضغط «إضافة».' : 'Active « Ouvrir comme app » si l’option apparaît, puis touche « Ajouter ».'}</span>
              </li>
            </ol>
            <p className="mt-5 rounded-xl border border-line bg-surface px-3.5 py-3 text-xs text-ink-3">
              {isArabic
                ? 'سيظهر رمز التطبيق على الشاشة الرئيسية لهذا الهاتف.'
                : 'L’icône apparaîtra sur l’écran d’accueil de cet iPhone.'}
            </p>
          </section>
        </div>
      )}
    </>
  );
};
