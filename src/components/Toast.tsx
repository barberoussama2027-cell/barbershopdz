import React from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle } from '@phosphor-icons/react';

interface ToastProps {
  message: string | null;
}

/**
 * Notification flottante, annoncée aux lecteurs d'écran (aria-live),
 * sans décaler le contenu de la page. Rendue dans un portail pour rester
 * fixée au viewport même si un parent animé crée un nouveau contexte.
 */
export const Toast: React.FC<ToastProps> = ({ message }) => {
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 md:bottom-8 z-[60] flex justify-center px-4"
    >
      {message && (
        <div className="lux-toast flex max-w-md items-center gap-2.5 rounded-2xl border border-success-line bg-success-soft px-4 py-3 text-sm font-semibold text-ink shadow-card">
          <CheckCircle weight="fill" className="lux-check-pop w-5 h-5 shrink-0 text-success" />
          <span>{message}</span>
        </div>
      )}
    </div>,
    document.body
  );
};
