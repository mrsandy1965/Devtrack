import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authAPI } from '../api/services';
import { session } from '../api/client';

export interface User {
  _id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  timezone: string;
  githubUsername?: string | null;
  githubVerified: boolean;
  careerScore: number;
  avatarUrl?: string | null;
  emailReminders: boolean;
  publicProfile: boolean;
  publicSlug?: string;
  plan: 'free' | 'pro';
  limits: { projects: number; habits: number; applications: number } | null;
  billing: { enabled: boolean; status?: string; proUntil?: string; cancelAtPeriodEnd: boolean; canManage: boolean };
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  /** True when the session couldn't be checked because the server didn't answer. */
  offline: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  /** Takes the token and user that sign-in and password endpoints return. */
  startSession: (data: { token: string; user: User }) => void;
  logout: () => void;
  refresh: () => Promise<void>;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(session.get()));
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setUser((await authAPI.getMe()).data.user);
      setOffline(false);
    } catch (err: any) {
      // The client already handles 401. Anything else is an outage, not a sign-out.
      if (err.response?.status !== 401) setOffline(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- set only once the request returns
    if (session.get()) refresh().finally(() => setLoading(false));
  }, [refresh]);

  const startSession = (data: { token: string; user: User }) => {
    session.set(data.token);
    setUser(data.user);
  };

  const login = async (email: string, password: string) => startSession((await authAPI.login({ email, password })).data);

  const register = async (name: string, email: string, password: string) => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    startSession((await authAPI.register({ name, email, password, timezone: timeZone })).data);
  };

  const logout = () => { session.clear(); setUser(null); };
  const updateUser = (data: Partial<User>) => setUser((prev) => (prev ? { ...prev, ...data } : prev));

  return (
    <AuthContext.Provider value={{ user, loading, offline, login, register, startSession, logout, refresh, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
