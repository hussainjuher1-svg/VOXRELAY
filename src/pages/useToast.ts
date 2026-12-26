import { useCallback, useEffect, useRef, useState } from 'react';

/** Reference toast behaviour: fixed pill, auto-dismiss after a short hold. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const showToast = useCallback((next: string) => {
    setMessage(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 2600);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { message, showToast };
}
