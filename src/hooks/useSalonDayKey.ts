import { useEffect, useState } from 'react';
import { getMsUntilNextSalonDay, getSalonDateString } from '../lib/periods';

/**
 * Retourne la date YYYY-MM-DD de la journée salon (coupure à 01h00)
 * et déclenche une mise à jour automatique à 01h00 ou au retour sur l'onglet.
 */
export function useSalonDayKey(): string {
  const [dayKey, setDayKey] = useState(() => getSalonDateString());

  useEffect(() => {
    let timerId: number | undefined;

    const scheduleNext = () => {
      window.clearTimeout(timerId);
      const delay = getMsUntilNextSalonDay();
      timerId = window.setTimeout(() => {
        setDayKey(getSalonDateString());
        scheduleNext();
      }, delay);
    };

    const syncIfChanged = () => {
      const current = getSalonDateString();
      setDayKey((prev) => (prev === current ? prev : current));
      scheduleNext();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncIfChanged();
      }
    };

    scheduleNext();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncIfChanged);

    return () => {
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncIfChanged);
    };
  }, []);

  return dayKey;
}
