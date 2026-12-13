import { useState } from 'react';
import { api } from '../api';
import { fromDateTimeLocal, toDateTimeLocal } from '../lib/events';
import { useToast } from '../toast';
import Modal from './Modal';

const blank = { code: '', name: '', venue: '', category: 'concert', startsAt: '', price: '', seatsAvailable: '' };

/** Create (no `event`) or edit (`event`) form for admins. Server validation errors are shown inline. */
export default function EventFormDialog({ event, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(event ? { ...event, startsAt: toDateTimeLocal(event.startsAt) } : blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const body = { ...form, startsAt: fromDateTimeLocal(form.startsAt), price: Number(form.price), seatsAvailable: Number(form.seatsAvailable) };
    try {
      if (event) await api.updateEvent(event.id, body); else await api.createEvent(body);
      toast(event ? 'Event updated' : 'Event created');
      onSaved();
    } catch (err) {
      setError(err.message); setBusy(false);
    }
  }

  const field = (k, label, props = {}) => (
    <div className={props.wide ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={`e-${k}`}>{label}</label>
      <input id={`e-${k}`} className="field" required value={form[k]} onChange={set(k)} {...props} wide={undefined} />
    </div>
  );

  return (
    <Modal title={event ? 'Edit event' : 'Add event'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {field('code', 'Event code', { placeholder: 'CON-001' })}
        {field('name', 'Name')}
        {field('venue', 'Venue')}
        <div>
          <label className="label" htmlFor="e-category">Category</label>
          <input id="e-category" list="categories" className="field" required value={form.category} onChange={set('category')} />
          <datalist id="categories"><option value="concert" /><option value="conference" /><option value="sports" /><option value="theatre" /></datalist>
        </div>
        {field('startsAt', 'Date and time', { type: 'datetime-local', wide: true })}
        {field('price', 'Ticket price', { type: 'number', min: 0, step: '0.01' })}
        {field('seatsAvailable', 'Seats available', { type: 'number', min: 0, step: 1 })}
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : event ? 'Save changes' : 'Create event'}</button>
        </div>
      </form>
    </Modal>
  );
}
