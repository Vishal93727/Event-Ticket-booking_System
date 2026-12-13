import { useState } from 'react';
import { api } from '../api';
import { useToast } from '../toast';
import Modal from './Modal';

export default function AddSeatsDialog({ event, onClose, onSaved }) {
  const toast = useToast();
  const [seats, setSeats] = useState('10');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    try {
      await api.addSeats(event.id, Number(seats));
      toast(`Added ${seats} seats to ${event.name}`);
      onSaved();
    } catch (err) { setError(err.message); }
  }

  return (
    <Modal title={`Add seats · ${event.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="mb-4 text-sm text-slate-500">Currently {event.seatsAvailable} seats available.</p>
        <label className="label" htmlFor="seats">Seats to add</label>
        <input id="seats" className="field" type="number" min={1} step={1} required value={seats} onChange={(e) => setSeats(e.target.value)} />
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary">Add seats</button>
        </div>
      </form>
    </Modal>
  );
}
