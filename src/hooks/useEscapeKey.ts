import { useEffect, useRef } from 'react';

/**
 * Ferme une modale avec la touche Échap quand elle est ouverte.
 * Le callback est stocké dans une ref pour ne pas réattacher l'écouteur à chaque rendu.
 */
export function useEscapeKey(active: boolean, onEscape: () => void): void {
  const callbackRef = useRef(onEscape);
  callbackRef.current = onEscape;

  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        callbackRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [active]);
}
