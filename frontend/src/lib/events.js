/** Pure helpers for event/booking UI rules. No DOM or network, so they are unit-tested. */

export const hasStarted = (event, now = new Date()) => new Date(event.startsAt) <= now;

export const isSoldOut = (event) => event.seatsAvailable <= 0;

/** Why the "Book" button must be disabled, or null when booking is possible. */
export function bookingBlockReason(event, now = new Date()) {
  if (hasStarted(event, now)) return 'Already started';
  if (isSoldOut(event)) return 'Sold out';
  return null;
}

/** Turns the search form into a query string, skipping empty fields. */
export function buildSearchQuery(filters) {
  const params = new URLSearchParams();
  for (const key of ['name', 'venue', 'category', 'from', 'to', 'minPrice', 'maxPrice']) {
    const value = String(filters[key] ?? '').trim();
    if (value) params.set(key, value);
  }
  return params.toString();
}

export function formatPrice(amount, currency = 'USD') {
  if (amount === 0) return 'Free';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

export const totalFor = (price, tickets) => Math.round(price * tickets * 100) / 100;

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const pad = (n) => String(n).padStart(2, '0');

/** ISO instant -> value for <input type="datetime-local"> in the viewer's timezone. */
export function toDateTimeLocal(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value (local time) -> ISO instant. */
export const fromDateTimeLocal = (value) => (value ? new Date(value).toISOString() : '');
