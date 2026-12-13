import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from './api';

const USER_KEY = 'ticketnest.user';
const AuthContext = createContext(null);

const readUser = () => { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; } };
const writeUser = (u) => { try { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); } catch { /* ignore */ } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (tokenStore.get() ? readUser() : null));

  const logout = useCallback(() => { tokenStore.set(null); writeUser(null); setUser(null); }, []);
  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  const login = useCallback(async (credentials) => {
    const { token, user: u } = await api.login(credentials);
    tokenStore.set(token); writeUser(u); setUser(u);
  }, []);

  const register = useCallback(async (details) => {
    await api.register(details);
    await login({ email: details.email, password: details.password });
  }, [login]);

  const value = useMemo(() => ({ user, login, register, logout }), [user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
