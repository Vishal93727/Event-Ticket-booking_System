const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

/** Controlled filter form. The parent debounces and fetches; this only edits the values. */
export default function SearchBar({ filters, onChange, onReset }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });
  const input = (key, label, props = {}) => (
    <div>
      <label className="label" htmlFor={`f-${key}`}>{label}</label>
      <input id={`f-${key}`} className="field" value={filters[key]} onChange={set(key)} {...props} />
    </div>
  );
  return (
    <form className="card grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => e.preventDefault()} aria-label="Search events">
      {input('name', 'Event name', { placeholder: 'e.g. Jazz night', type: 'search' })}
      {input('venue', 'Venue', { placeholder: 'e.g. City Arena', type: 'search' })}
      <div>
        <label className="label" htmlFor="f-category">Category</label>
        <select id="f-category" className="field capitalize" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {input('minPrice', 'Min price', { type: 'number', min: 0, inputMode: 'decimal', placeholder: '0' })}
        {input('maxPrice', 'Max price', { type: 'number', min: 0, inputMode: 'decimal', placeholder: 'Any' })}
      </div>
      {input('from', 'From date', { type: 'date' })}
      {input('to', 'To date', { type: 'date' })}
      <div className="flex items-end sm:col-span-2">
        <button type="button" className="btn-ghost" onClick={onReset}>Clear filters</button>
      </div>
    </form>
  );
}
