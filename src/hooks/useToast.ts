import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastTone } from '../components/Toast';

export interface ToastState {
  message: string;
  tone: ToastTone;
}

/**
 * Formate un message d'erreur réseau ou serveur pour l'affichage utilisateur.
 */
export function formatActionError(
  error: string | null | undefined,
  fallback: string,
  networkFallback?: string
): string {
  const trimmed = error?.trim() ?? '';
  if (!trimmed) return fallback;
  if (
    networkFallback &&
    /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(trimmed)
  ) {
    return networkFallback;
  }
  return trimmed;
}

/**
 * Gère un toast temporaire avec nettoyage automatique des minuteurs.
 */
export function useToast(defaultDurationMs = 3000) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      window.clearTimeout(timerRef.current);
    };
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'success', durationMs = defaultDurationMs) => {
      window.clearTimeout(timerRef.current);
      setToast({ message, tone });
      timerRef.current = window.setTimeout(() => {
        setToast(null);
      }, durationMs);
    },
    [defaultDurationMs]
  );

  const showError = useCallback(
    (message: string) => {
      showToast(message, 'error', 4500);
    },
    [showToast]
  );

  return { toast, showToast, showError };
}
