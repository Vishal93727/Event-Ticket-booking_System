import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "@/auth";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Ticket } from "lucide-react";

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { completeLocalLogin, completeLocalRegister } = useAuth();
  const isSignup = pathname === "/signup";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      if (isSignup) {
        await completeLocalRegister({ name, email, password });
      } else {
        await completeLocalLogin({ email, password });
      }
      const redirectPath = localStorage.getItem("redirectPath") || (isSignup ? "/" : "/dashboard");
      localStorage.removeItem("redirectPath");
      navigate(redirectPath);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Login failed");
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center px-5 py-5">
        <Link to="/" className="flex items-center gap-2 font-semibold text-primary">
          <Ticket className="h-5 w-5" />
          <span className="font-display text-xl">TicketNest</span>
        </Link>
      </header>
      <div className="mx-auto grid min-h-[calc(100vh-76px)] max-w-6xl items-center gap-12 px-5 pb-12 md:grid-cols-2">
        <section className="max-w-lg">
          <p className="mb-4 inline-flex rounded-full bg-accent/25 px-3 py-1 text-sm font-medium text-secondary-foreground">Live events, zero queues</p>
          <h1 className="font-display text-4xl font-bold leading-tight text-foreground sm:text-5xl">
            Find your next night out.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            Browse concerts, conferences, matches and plays. Pick your tickets, and keep every booking in one place.
          </p>
        </section>
        <form onSubmit={handleSubmit} className="w-full max-w-md justify-self-center space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              {isSignup ? "Create your account" : "Welcome back"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {isSignup ? "Start collecting the moments that matter." : "Sign in to find your tickets and events."}
            </p>
          </div>
          {isSignup && (
            <label className="block text-sm font-medium" htmlFor="name">
              Full name
              <Input id="name" className="mt-1.5 bg-white" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
          )}
          <label className="block text-sm font-medium" htmlFor="email">
            Email
            <Input id="email" className="mt-1.5 bg-white" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="block text-sm font-medium" htmlFor="password">
            Password
            <Input id="password" className="mt-1.5 bg-white" type="password" autoComplete={isSignup ? "new-password" : "current-password"} minLength={isSignup ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} required />
            {isSignup && <span className="mt-1 block text-xs text-muted-foreground">Use at least 8 characters.</span>}
          </label>
          {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90" disabled={isSubmitting}>
            {isSubmitting ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {isSignup ? "Already have an account? " : "New to TicketNest? "}
            <Link className="font-semibold text-primary hover:underline" to={isSignup ? "/login" : "/signup"}>
              {isSignup ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
};

export default LoginPage;
