import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

interface LocalProfile {
  preferred_username: string;
  email: string;
  sub: string;
}

interface LocalUser {
  access_token: string;
  profile: LocalProfile;
}

interface LoginRequest {
  email: string;
  password: string;
}

interface RegistrationRequest extends LoginRequest {
  name: string;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: LocalUser | undefined;
  signinRedirect: () => Promise<void>;
  signoutRedirect: () => Promise<void>;
  completeLocalLogin: (request: LoginRequest) => Promise<void>;
  completeLocalRegister: (request: RegistrationRequest) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const LocalAuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<LocalUser>();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      localStorage.removeItem("devtiro-local-auth");
      const stored = localStorage.getItem("ticketnest-auth");
      if (stored) setUser(JSON.parse(stored) as LocalUser);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signinRedirect = async () => {
    localStorage.setItem("redirectPath", globalThis.location.pathname + globalThis.location.search);
    globalThis.location.assign("/login");
  };

  const signoutRedirect = async () => {
    localStorage.removeItem("ticketnest-auth");
    setUser(undefined);
    globalThis.location.assign("/");
  };

  const authenticate = async (path: string, request: LoginRequest | RegistrationRequest) => {
    const response = await fetch(`/api/v1/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    const body = await response.json();
    if (!response.ok) {
      throw new Error(body.error || "Login failed");
    }

    const localUser: LocalUser = {
      access_token: body.access_token,
      profile: body.profile,
    };
    localStorage.setItem("ticketnest-auth", JSON.stringify(localUser));
    setUser(localUser);
  };

  const completeLocalLogin = (request: LoginRequest) => authenticate("login", request);
  const completeLocalRegister = (request: RegistrationRequest) => authenticate("register", request);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: Boolean(user),
        isLoading,
        user,
        signinRedirect,
        signoutRedirect,
        completeLocalLogin,
        completeLocalRegister,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside LocalAuthProvider");
  return context;
};
