import { useSyncExternalStore } from 'react';

/** Hash routes, so the workspace runs from any static host or subfolder. */
export interface Route {
  page: string;
  id: string | null;
  query: URLSearchParams;
}

export function parseHash(hash: string): Route {
  const [path = '', search = ''] = hash.replace(/^#\/?/, '').split('?');
  const [page, id] = path.split('/').map(decodeURIComponent);
  return { page: page || 'dashboard', id: id || null, query: new URLSearchParams(search) };
}

export function href(page: string, id?: string | null, query?: Record<string, string>): string {
  const search = query ? `?${new URLSearchParams(query)}` : '';
  return `#/${page}${id ? `/${encodeURIComponent(id)}` : ''}${search}`;
}

export function go(target: string) {
  window.location.hash = target.replace(/^#/, '');
}

let cachedHash: string | null = null;
let cachedRoute: Route = parseHash('');

function current(): Route {
  if (cachedHash !== window.location.hash) {
    cachedHash = window.location.hash;
    cachedRoute = parseHash(cachedHash);
  }
  return cachedRoute;
}

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, current);
}
