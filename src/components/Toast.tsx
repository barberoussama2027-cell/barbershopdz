import React from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, WarningCircle } from '@phosphor-icons/react';

export type ToastTone = 'success' | 'error';

interface ToastProps {
  message: string | null;
  tone?: ToastTone;
}

/**
 * Notification flottante, annoncée aux lecteurs d'écran (aria-live),
 * sans décaler le contenu de la page. Rendue dans un portail pour rester
 * fixée au viewport même si un parent animé crée un nouveau contexte.
 */
export const Toast: React.FC<ToastProps> = ({ message, tone = 'success' }) => {
  const isError = tone === 'error';

  return createPortal(
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className="pointer-events-none fixed inset-x-0 bottom-24 md:bottom-8 z-[60] flex justify-center px-4"
    >
      {message && (
        <div
          className={`lux-toast flex max-w-md items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-card ${
            isError
              ? 'border-danger-line bg-danger-soft text-danger'
              : 'border-success-line bg-success-soft text-ink'
          }`}
        >
          {isError ? (
            <WarningCircle weight="fill" className="lux-check-pop w-5 h-5 shrink-0 text-danger" />
          ) : (
            <CheckCircle weight="fill" className="lux-check-pop w-5 h-5 shrink-0 text-success" />
          )}
          <span>{message}</span>
        </div>
      )}
    </div>,
    document.body
  );
};
