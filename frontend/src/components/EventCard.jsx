import { bookingBlockReason, formatDateTime, formatPrice } from '../lib/events';

const THEMES = {
  concert: 'from-amber-400 to-orange-500',
  conference: 'from-nest-500 to-nest-800',
  sports: 'from-emerald-500 to-teal-700',
  theatre: 'from-rose-500 to-purple-700',
};
const themeFor = (c) => THEMES[c?.toLowerCase()] || 'from-slate-500 to-slate-700';

export default function EventCard({ event, onBook }) {
  const blocked = bookingBlockReason(event);
  const low = !blocked && event.seatsAvailable <= 10;
  return (
    <article className="card flex flex-col overflow-hidden">
      <div className={`flex items-end justify-between bg-gradient-to-br ${themeFor(event.category)} p-4 pt-10 text-white`}>
        <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold capitalize backdrop-blur">{event.category}</span>
        <span className="font-display text-2xl font-bold">{formatPrice(event.price)}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="font-display text-lg font-bold leading-snug text-nest-900">{event.name}</h3>
          <p className="text-sm text-slate-500">{event.venue}</p>
        </div>
        <p className="text-sm font-medium text-slate-700">{formatDateTime(event.startsAt)}</p>
        <p className={`text-sm ${blocked === 'Sold out' ? 'font-semibold text-red-700' : low ? 'font-semibold text-amber-700' : 'text-slate-500'}`}>
          {blocked === 'Sold out' ? 'No seats left' : low ? `Only ${event.seatsAvailable} seats left` : `${event.seatsAvailable} seats available`}
        </p>
        <button type="button" className="btn-primary mt-auto" disabled={!!blocked} onClick={() => onBook(event)}>
          {blocked || 'Book tickets'}
        </button>
      </div>
    </article>
  );
}
