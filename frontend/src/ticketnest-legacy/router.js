import { useEffect, useState } from 'react';

/** Minimal hash router (#/path) so the SPA needs no server-side routing config. */
const current = () => window.location.hash.replace(/^#/, '') || '/';

export function useRoute() {
  const [path, setPath] = useState(current);
  useEffect(() => {
    const onChange = () => setPath(current());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return path;
}

export const navigate = (path) => { window.location.hash = path; };
