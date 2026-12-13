import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth";
import { useNavigate } from "react-router";

const OrganizersLandingPage: React.FC = () => {
  const { isAuthenticated, isLoading, signinRedirect, signoutRedirect } =
    useAuth();

  const navigate = useNavigate();

  if (isLoading) {
    return <p>Loading...</p>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <div className="container mx-auto flex justify-end px-4 py-4">
        {isAuthenticated ? (
          <div className="flex gap-4">
            <Button
              onClick={() => navigate("/dashboard/events")}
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
            <Button className="cursor-pointer" onClick={() => signinRedirect()}>
              Log in
            </Button>
          </div>
        )}
      </div>

      <main className="container mx-auto px-4 py-16">
        <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
          {/* Left Column */}
          <div className="space-y-4">
            <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl">
              Create, Manage, and Sell Events Tickets with Ease
            </h1>
            <p className="text-lg text-muted-foreground">
              A complete platform for event organizers to create events, sell
              tickets, and validate attendees with QR Codes.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button
                className="cursor-pointer"
                onClick={() => navigate("/dashboard/events")}
              >
                Create an Event
              </Button>
              <Button variant="outline" onClick={() => navigate("/")}>Browse Events</Button>
            </div>
          </div>
          {/* Right Column */}
          <div className="aspect-[4/3] w-full max-w-lg overflow-hidden rounded-xl border border-border">
            <img
              src="organizers-landing-hero.png"
              alt="A busy concert"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </main>
    </div>
  );
};

export default OrganizersLandingPage;
