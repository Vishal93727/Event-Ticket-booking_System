import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { formatDateTime, formatPrice } from '../lib/events';
import { useToast } from '../toast';

const STATUS = { confirmed: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-slate-200 text-slate-600' };

export default function BookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setBookings((await api.myBookings()).bookings); setError(''); } catch (err) { setError(err.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function cancel(b) {
    if (!window.confirm(`Cancel ${b.tickets} ticket(s) for ${b.event.name}?`)) return;
    try { await api.cancelBooking(b.id); toast('Booking cancelled. Your tickets were released.'); await load(); }
    catch (err) { toast(err.message, 'error'); load(); }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-nest-900">My bookings</h1>
        <p className="text-slate-500">Cancel any time before the event starts.</p>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {bookings === null && !error && <div className="card h-28 animate-pulse bg-sand-200/60" aria-busy="true" />}
      {bookings?.length === 0 && (
        <div className="card p-10 text-center">
          <p className="font-display text-xl font-bold text-nest-900">No bookings yet</p>
          <a href="#/" className="btn-primary mt-4">Browse events</a>
        </div>
      )}
      <ul className="space-y-4">
        {bookings?.map((b) => (
          <li key={b.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-nest-900">{b.event.name}</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS[b.status]}`}>{b.status}</span>
              </div>
              <p className="text-sm text-slate-500">{b.event.venue} · {formatDateTime(b.event.startsAt)}</p>
              <p className="text-sm text-slate-700">
                {b.tickets} × {formatPrice(b.unitPrice)} = <strong>{formatPrice(b.totalPrice)}</strong>
                <span className="text-slate-400"> · booked {formatDateTime(b.bookedAt)}</span>
              </p>
            </div>
            {b.status === 'confirmed' && (
              <button type="button" className="btn-danger shrink-0" disabled={!b.canCancel} onClick={() => cancel(b)}
                title={b.canCancel ? undefined : 'The event has already started'}>
                {b.canCancel ? 'Cancel booking' : 'Event started'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
