import { useState } from 'react';
import { api } from '../api';
import { formatDateTime, formatPrice, totalFor } from '../lib/events';
import { useToast } from '../toast';
import Modal from './Modal';

/** Lets the user choose how many tickets to book (1..seats available) and confirms the total. */
export default function BookDialog({ event, onClose, onBooked }) {
  const toast = useToast();
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const clamp = (n) => Math.min(event.seatsAvailable, Math.max(1, n));

  async function confirm() {
    setBusy(true); setError('');
    try {
      await api.book(event.id, tickets);
      toast(`Booked ${tickets} ticket${tickets > 1 ? 's' : ''} for ${event.name}`);
      onBooked();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={`Book ${event.name}`} onClose={onClose}>
      <p className="text-sm text-slate-500">{event.venue} · {formatDateTime(event.startsAt)}</p>
      <div className="mt-5">
        <label className="label" htmlFor="tickets">Number of tickets</label>
        <div className="flex items-center gap-3">
          <button type="button" className="btn-ghost !px-4" aria-label="Fewer tickets" onClick={() => setTickets(clamp(tickets - 1))} disabled={tickets <= 1}>−</button>
          <input id="tickets" type="number" min={1} max={event.seatsAvailable} value={tickets} className="field w-20 text-center"
            onChange={(e) => setTickets(clamp(Math.floor(Number(e.target.value)) || 1))} />
          <button type="button" className="btn-ghost !px-4" aria-label="More tickets" onClick={() => setTickets(clamp(tickets + 1))} disabled={tickets >= event.seatsAvailable}>+</button>
          <span className="text-xs text-slate-500">{event.seatsAvailable} available</span>
        </div>
      </div>
      <dl className="mt-5 space-y-1 rounded-xl bg-nest-50 p-4 text-sm">
        <div className="flex justify-between"><dt className="text-slate-600">{formatPrice(event.price)} × {tickets}</dt><dd className="font-display text-lg font-bold text-nest-900">{formatPrice(totalFor(event.price, tickets))}</dd></div>
      </dl>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-accent" onClick={confirm} disabled={busy}>{busy ? 'Booking…' : 'Confirm booking'}</button>
      </div>
    </Modal>
  );
}
