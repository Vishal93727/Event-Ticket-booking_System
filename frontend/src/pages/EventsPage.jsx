import { useState } from 'react';
import BookDialog from '../components/BookDialog';
import EventCard from '../components/EventCard';
import SearchBar from '../components/SearchBar';
import { useEvents } from '../lib/useEvents';

const EMPTY = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

export default function EventsPage() {
  const [filters, setFilters] = useState(EMPTY);
  const [booking, setBooking] = useState(null);
  const { events, loading, error, reload } = useEvents(filters);
  const filtered = Object.values(filters).some(Boolean);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-nest-900">Upcoming events</h1>
        <p className="text-slate-500">Search by name, venue, category, date or price.</p>
      </div>
      <SearchBar filters={filters} onChange={setFilters} onReset={() => setFilters(EMPTY)} />

      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {loading && !events.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="card h-64 animate-pulse bg-sand-200/60" />)}
        </div>
      ) : events.length === 0 && !error ? (
        <div className="card p-10 text-center">
          <p className="font-display text-xl font-bold text-nest-900">{filtered ? 'No events match your filters' : 'No upcoming events yet'}</p>
          <p className="mt-1 text-sm text-slate-500">{filtered ? 'Try widening your search.' : 'Check back soon.'}</p>
        </div>
      ) : (
        <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
          {events.map((e) => <EventCard key={e.id} event={e} onBook={setBooking} />)}
        </div>
      )}

      {booking && <BookDialog event={booking} onClose={() => setBooking(null)} onBooked={() => { setBooking(null); reload(); }} />}
    </div>
  );
}
