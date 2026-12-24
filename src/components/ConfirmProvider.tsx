import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Warning } from '@phosphor-icons/react';
import { useLanguage } from '../context/LanguageContext';

export interface ConfirmOptions {
  /** Question affichée à l'utilisateur. */
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** 'danger' colore l'action en rouge pour une suppression. */
  tone?: 'danger' | 'default';
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Affiche une boîte de confirmation accessible et résout true/false. */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm doit être utilisé dans un ConfirmProvider');
  }
  return ctx;
}

type PendingConfirm = ConfirmOptions & { resolve: (accepted: boolean) => void };

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useLanguage();
  const [request, setRequest] = useState<PendingConfirm | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const requestRef = useRef<PendingConfirm | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      // Si une confirmation est déjà ouverte, on la refuse proprement.
      const previous = requestRef.current;
      const next: PendingConfirm = { ...options, resolve };
      requestRef.current = next;
      setRequest(next);
      previous?.resolve(false);
    });
  }, []);

  const close = useCallback((accepted: boolean) => {
    const current = requestRef.current;
    requestRef.current = null;
    setRequest(null);
    current?.resolve(accepted);
  }, []);

  useEffect(() => {
    if (!request) return;

    // Capture avant les autres écouteurs de touche (modales) pour qu'Échap
    // ne ferme que cette confirmation.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close(false);
      }
    };

    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelButtonRef.current?.focus();
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      previouslyFocused?.focus?.();
    };
  }, [request, close]);

  const isDanger = request?.tone === 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && (
        <div
          className="lux-modal-backdrop fixed inset-0 z-[70] flex items-end justify-center bg-black/75 p-4 sm:items-center"
          onClick={() => close(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-message"
            className="lux-modal-panel w-full max-w-sm space-y-5 rounded-t-modal border border-line bg-surface-2 p-6 shadow-xl sm:rounded-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  isDanger ? 'bg-danger-soft text-danger' : 'bg-brass/15 text-brass'
                }`}
              >
                <Warning weight="fill" className="h-5 w-5" />
              </div>
              <p
                id="confirm-dialog-message"
                className="pt-2 text-sm font-semibold leading-relaxed text-ink"
              >
                {request.message}
              </p>
            </div>

            <div className="flex gap-2.5">
              <button
                ref={cancelButtonRef}
                type="button"
                onClick={() => close(false)}
                className="lux-btn-secondary flex-1 py-2.5 text-sm font-semibold cursor-pointer"
              >
                {request.cancelLabel ?? t('app.cancel')}
              </button>
              <button
                type="button"
                onClick={() => close(true)}
                className={`lux-btn flex-1 py-2.5 text-sm font-bold cursor-pointer ${
                  isDanger
                    ? 'bg-danger text-canvas hover:brightness-110'
                    : 'bg-brass text-brass-ink hover:bg-brass-hover'
                }`}
              >
                {request.confirmLabel ?? t('app.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};
