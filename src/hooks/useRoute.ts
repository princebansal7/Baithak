import { useCallback, useEffect, useState } from 'react';
import { GameMode, gameById, gameBySlug } from '../constants/games';

export type Route = 'home' | GameMode;

// Hash routing keeps every game linkable (/#/pictionary) and works on GitHub Pages
// without any server rewrites.
const read = (): Route => gameBySlug(window.location.hash.replace(/^#\/?/, ''))?.id ?? 'home';

export function useRoute() {
  const [route, setRoute] = useState<Route>(read);

  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((to: Route) => {
    window.location.hash = to === 'home' ? '/' : `/${gameById(to).slug}`;
  }, []);

  return { route, navigate };
}
