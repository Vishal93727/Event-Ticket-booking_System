import { useAuth } from '../auth';
import { navigate } from '../router';

const Logo = () => (
  <span className="flex items-center gap-2 font-display text-xl font-bold text-nest-800">
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#1e6361" /><path d="M8 12h16v3a2 2 0 0 0 0 4v3H8v-3a2 2 0 0 0 0-4z" fill="#fbbf24" /></svg>
    TicketNest
  </span>
);

export default function Navbar({ path }) {
  const { user, logout } = useAuth();
  const link = (to, label) => (
    <a href={`#${to}`} aria-current={path === to ? 'page' : undefined}
      className={`rounded-lg px-3 py-2 text-sm font-medium transition ${path === to ? 'bg-nest-100 text-nest-800' : 'text-slate-600 hover:bg-sand-100'}`}>{label}</a>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-sand-200 bg-sand-50/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <a href="#/" aria-label="TicketNest home"><Logo /></a>
        <nav className="flex flex-wrap items-center gap-1" aria-label="Main">
          {user ? (
            <>
              {link('/', 'Events')}
              {link('/bookings', 'My Bookings')}
              {user.role === 'admin' && link('/admin', 'Manage')}
              <span className="mx-2 hidden text-sm text-slate-500 sm:inline">Hi, {user.name.split(' ')[0]}</span>
              <button type="button" className="btn-ghost !px-3 !py-2" onClick={() => { logout(); navigate('/login'); }}>Log out</button>
            </>
          ) : (
            <>{link('/login', 'Log in')}<a href="#/register" className="btn-primary !py-2">Sign up</a></>
          )}
        </nav>
      </div>
    </header>
  );
}
