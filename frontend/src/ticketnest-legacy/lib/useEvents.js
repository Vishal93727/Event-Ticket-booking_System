import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { buildSearchQuery } from './events';

/** Loads upcoming events matching `filters` (debounced). `reload()` refetches after a booking/edit. */
export function useEvents(filters, delay = 300, admin = false) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const query = buildSearchQuery(filters);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { events: list } = admin ? await api.adminEvents() : await api.searchEvents(query);
        if (!cancelled) { setEvents(list); setError(''); }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, delay);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, tick, delay, admin]);

  return { events, loading, error, reload: useCallback(() => setTick((t) => t + 1), []) };
}
