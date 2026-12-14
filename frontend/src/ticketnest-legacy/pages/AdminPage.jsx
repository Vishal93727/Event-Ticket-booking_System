import { useState } from 'react';
import { api } from '../api';
import AddSeatsDialog from '../components/AddSeatsDialog';
import EventFormDialog from '../components/EventFormDialog';
import { formatDateTime, formatPrice } from '../lib/events';
import { useEvents } from '../lib/useEvents';
import { useToast } from '../toast';

const NONE = {};

/** Admin console: create, edit, delete events and add seats. */
export default function AdminPage() {
  const toast = useToast();
  const { events, loading, error, reload } = useEvents(NONE, 0, true);
  const [dialog, setDialog] = useState(null); // { type: 'form' | 'seats', event? }
  const done = () => { setDialog(null); reload(); };

  async function remove(e) {
    if (!window.confirm(`Delete "${e.name}"? This cannot be undone.`)) return;
    try { await api.deleteEvent(e.id); toast('Event deleted'); reload(); } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-nest-900">Manage events</h1>
          <p className="text-slate-500">All events, including past events. Events with confirmed bookings cannot be deleted.</p>
        </div>
        <button type="button" className="btn-accent" onClick={() => setDialog({ type: 'form' })}>+ Add event</button>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!loading && events.length === 0 && !error && <div className="card p-10 text-center text-slate-500">No events yet. Add your first one.</div>}

      <div className="space-y-3">
        {events.map((e) => (
          <div key={e.id} className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold text-nest-900">{e.name} <span className="ml-1 rounded bg-sand-100 px-1.5 py-0.5 font-sans text-xs font-medium text-slate-500">{e.code}</span></p>
              <p className="text-sm text-slate-500"><span className="capitalize">{e.category}</span> · {e.venue} · {formatDateTime(e.startsAt)}</p>
              <p className="text-sm text-slate-700">{formatPrice(e.price)} · <strong>{e.seatsAvailable}</strong> seats left</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" onClick={() => setDialog({ type: 'seats', event: e })}>Add seats</button>
              <button type="button" className="btn-ghost" onClick={() => setDialog({ type: 'form', event: e })}>Edit</button>
              <button type="button" className="btn-danger" onClick={() => remove(e)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {dialog?.type === 'form' && <EventFormDialog event={dialog.event} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog?.type === 'seats' && <AddSeatsDialog event={dialog.event} onClose={() => setDialog(null)} onSaved={done} />}
    </div>
  );
}
