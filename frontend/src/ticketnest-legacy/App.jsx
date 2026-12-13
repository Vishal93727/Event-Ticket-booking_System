import { useEffect } from 'react';
import { useAuth } from './auth';
import Navbar from './components/Navbar';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';
import BookingsPage from './pages/BookingsPage';
import EventsPage from './pages/EventsPage';
import { navigate, useRoute } from './router';

/** Route table. `auth: true` pages need a login, `admin: true` pages need the admin role. */
const ROUTES = {
  '/': { page: EventsPage, auth: true },
  '/bookings': { page: BookingsPage, auth: true },
  '/admin': { page: AdminPage, auth: true, admin: true },
  '/login': { page: () => <AuthPage mode="login" />, guest: true },
  '/register': { page: () => <AuthPage mode="register" />, guest: true },
};

export default function App() {
  const path = useRoute();
  const { user } = useAuth();
  const route = ROUTES[path] || ROUTES['/'];

  // Redirect instead of rendering a page the visitor may not see.
  const redirect = (route.auth && !user) ? '/login' : (route.guest && user) ? '/' : (route.admin && user?.role !== 'admin') ? '/' : null;
  useEffect(() => { if (redirect) navigate(redirect); }, [redirect]);

  const Page = route.page;
  return (
    <>
      <Navbar path={path} />
      <main>{redirect ? null : <Page />}</main>
      <footer className="py-8 text-center text-xs text-slate-400">TicketNest · Event Ticket Booking System</footer>
    </>
  );
}
