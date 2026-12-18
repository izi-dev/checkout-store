import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_FILTERS, filtersFromSearch, filtersToSearch, type CatalogFilters } from './catalogFilters';

/** Catalogue filters kept in the URL (?q=&categoria=&precio=&disponibles=&orden=). */
export function useCatalogFilters() {
  const [filters, setFilters] = useState<CatalogFilters>(() => filtersFromSearch(window.location.search));
  const current = useRef(filters);

  // Back/forward buttons restore the filters of that history entry.
  useEffect(() => {
    const onPopState = () => {
      current.current = filtersFromSearch(window.location.search);
      setFilters(current.current);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const update = useCallback((changes: Partial<CatalogFilters>, { replace = false } = {}) => {
    const next = { ...current.current, ...changes };
    current.current = next;
    const url = `${window.location.pathname}${filtersToSearch(next)}${window.location.hash}`;
    // Typing replaces the entry; explicit choices add one so "back" undoes them.
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
    setFilters(next);
  }, []);

  const reset = useCallback(() => update(DEFAULT_FILTERS), [update]);

  return { filters, update, reset };
}
