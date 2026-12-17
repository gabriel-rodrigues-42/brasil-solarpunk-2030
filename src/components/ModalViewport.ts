import { useEffect, useState } from 'react';

/** Same query as the `short-landscape:` Tailwind variant (phones held sideways). */
export const MQ_SHORT_LANDSCAPE = '(orientation: landscape) and (max-height: 500px)';

function matches(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}

/** Live media-query match, for modals that need a different DOM structure (not just styles) per viewport. */
export function useMediaQuery(query: string): boolean {
  const [hit, setHit] = useState(() => matches(query));
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(query);
    const update = () => setHit(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query]);
  return hit;
}

export function useShortLandscape(): boolean {
  return useMediaQuery(MQ_SHORT_LANDSCAPE);
}
