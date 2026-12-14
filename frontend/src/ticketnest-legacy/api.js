/** Thin fetch wrapper for the TicketNest API. Adds the bearer token and normalises errors. */
const BASE = import.meta.env.VITE_API_URL || '';
const TOKEN_KEY = 'ticketnest.token';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const tokenStore = {
  get() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ } },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(method, path, body) {
  const token = tokenStore.get();
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data.error || 'Something went wrong');
  }
  return data;
}

export const api = {
  register: (b) => request('POST', '/api/auth/register', b),
  login: (b) => request('POST', '/api/auth/login', b),
  searchEvents: (qs) => request('GET', `/api/events/search${qs ? `?${qs}` : ''}`),
  adminEvents: () => request('GET', '/api/admin/events'),
  createEvent: (b) => request('POST', '/api/events', b),
  updateEvent: (id, b) => request('PUT', `/api/events/${id}`, b),
  deleteEvent: (id) => request('DELETE', `/api/events/${id}`),
  addSeats: (id, seats) => request('POST', `/api/events/${id}/add-seats`, { seats }),
  book: (id, tickets) => request('POST', `/api/events/${id}/book`, { tickets }),
  myBookings: () => request('GET', '/api/bookings/me'),
  cancelBooking: (id) => request('POST', `/api/bookings/${id}/cancel`),
};
