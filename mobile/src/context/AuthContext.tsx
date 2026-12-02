import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, clearStoredToken, getStoredToken, setStoredToken } from '../api/client';

export interface MemberUser {
  id: number;
  email?: string;
  phone?: string;
  role: string;
  memberId?: number;
  member?: {
    id: number;
    memberCode?: string;
    fullName: string;
    email?: string;
    phone?: string;
    dateOfBirth?: string;
    weddingDate?: string;
    address?: string;
    status?: string;
  };
}

interface AuthContextValue {
  user: MemberUser | null;
  loading: boolean;
  signInWithToken: (token: string) => Promise<void>;
  refreshMe: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signInWithToken: async () => {},
  refreshMe: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MemberUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const token = await getStoredToken();
      if (!token) {
        setUser(null);
        return;
      }
      const res = await apiFetch<{ user: MemberUser }>('/api/auth/me');
      setUser(res.user);
    } catch {
      await clearStoredToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const signInWithToken = async (token: string) => {
    await setStoredToken(token);
    await refreshMe();
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    } finally {
      await clearStoredToken();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInWithToken, refreshMe, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
