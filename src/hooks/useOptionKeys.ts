import { useEffect, useRef } from 'react';

/** Lets keyboard players answer with 1, 2, 3... instead of reaching for the mouse. */
export function useOptionKeys(count: number, enabled: boolean, onPick: (index: number) => void) {
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const index = Number(e.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < count) pickRef.current(index);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count, enabled]);
}
