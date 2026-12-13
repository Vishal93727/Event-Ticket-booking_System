import { useAuth } from "@/auth";
import { Button } from "../components/ui/button";
import { useNavigate } from "react-router";
import { Input } from "@/components/ui/input";
import { AlertCircle, Search, Ticket } from "lucide-react";
import { Link } from "react-router";
import { useEffect, useState } from "react";
import { PublishedEventSummary, SpringBootPagination } from "@/domain/domain";
import { listPublishedEvents, searchPublishedEvents } from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import PublishedEventCard from "@/components/published-event-card";
import { SimplePagination } from "@/components/simple-pagination";

const AttendeeLandingPage: React.FC = () => {
  const { isAuthenticated, isLoading, signinRedirect, signoutRedirect } =
    useAuth();

  const navigate = useNavigate();

  const [page, setPage] = useState(0);
  const [publishedEvents, setPublishedEvents] = useState<
    SpringBootPagination<PublishedEventSummary> | undefined
  >();
  const [error, setError] = useState<string | undefined>();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (query && query.length > 0) {
      queryPublishedEvents();
    } else {
      refreshPublishedEvents();
    }
  }, [page]);

  const refreshPublishedEvents = async () => {
    try {
      setPublishedEvents(await listPublishedEvents(page));
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else if (typeof err === "string") {
        setError(err);
      } else {
        setError("An unknown error has occurred");
      }
    }
  };

  const queryPublishedEvents = async () => {
    if (!query.trim()) {
      await refreshPublishedEvents();
      return;
    }

    try {
      setPublishedEvents(await searchPublishedEvents(query.trim(), page));
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else if (typeof err === "string") {
        setError(err);
      } else {
        setError("An unknown error has occurred");
      }
    }
  };

  if (error) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Alert variant="destructive" className="border-red-200 bg-red-50">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (isLoading) {
    return <p>Loading...</p>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto flex items-center justify-between gap-4 px-4 py-4">
        <Link to="/" className="flex items-center gap-2 text-primary">
          <Ticket className="h-5 w-5" />
          <span className="font-display text-xl font-semibold">TicketNest</span>
        </Link>
        {isAuthenticated ? (
          <div className="flex gap-4">
            <Button
              onClick={() => navigate("/dashboard")}
              className="cursor-pointer"
            >
              Dashboard
            </Button>
            <Button
              className="cursor-pointer"
              onClick={() => signoutRedirect()}
            >
              Log out
            </Button>
          </div>
        ) : (
          <div className="flex gap-4">
            <Button variant="ghost" onClick={() => navigate("/login")}>Log in</Button>
            <Button className="bg-primary text-primary-foreground" onClick={() => navigate("/signup")}>Create account</Button>
          </div>
        )}
      </div>
      <section className="container mx-auto grid items-center gap-8 px-4 pb-10 pt-5 md:grid-cols-[1fr_0.85fr] md:gap-12 md:pb-14">
        <div className="py-5 md:py-12">
          <p className="mb-3 inline-flex rounded-full bg-accent/25 px-3 py-1 text-sm font-medium text-secondary-foreground">Live events, zero queues</p>
          <h1 className="max-w-xl font-display text-4xl font-bold leading-tight sm:text-5xl">Find your next night out.</h1>
          <p className="mt-4 max-w-lg text-lg text-muted-foreground">Browse concerts, conferences, matches and plays. Pick your tickets, and keep every booking in one place.</p>
          <div className="mt-7 flex max-w-lg gap-2">
            <Input className="bg-white" aria-label="Search events" placeholder="Search events or venues" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") queryPublishedEvents(); }} />
            <Button aria-label="Search" title="Search events" onClick={queryPublishedEvents} className="bg-primary text-primary-foreground"><Search /></Button>
          </div>
        </div>
        <img src="/organizers-landing-hero.png" alt="A crowd enjoying a live event" className="max-h-[320px] w-full rounded-xl object-cover md:max-h-[380px]" />
      </section>
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-display text-2xl font-semibold">Discover events</h2>
          <Link to="/ticketnest#/" className="text-sm font-semibold text-primary hover:underline">TicketNest bookings</Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {publishedEvents?.content?.map((publishedEvent) => (
          <PublishedEventCard
            publishedEvent={publishedEvent}
            key={publishedEvent.id}
          />
        ))}
        </div>

        {publishedEvents && (
        <div className="flex w-full justify-center py-8">
          <SimplePagination
            pagination={publishedEvents}
            onPageChange={setPage}
          />{" "}
        </div>
        )}
      </section>
    </div>
  );
};

export default AttendeeLandingPage;
