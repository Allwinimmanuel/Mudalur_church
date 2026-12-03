import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch } from '../api/client';
import { useAuth } from './AuthContext';

export interface ChurchSummary {
  id: number;
  churchCode: string;
  name: string;
  city: string;
  state: string;
  logoUrl?: string;
}

export interface ApprovedMembership {
  id: number;
  membershipType: 'PRIMARY' | 'SECONDARY' | string;
  approvalStatus: string;
  church: ChurchSummary;
}

interface ChurchContextValue {
  memberships: ApprovedMembership[];
  activeChurch: ChurchSummary | null;
  switchChurch: (churchId: number) => void;
  refreshMemberships: () => Promise<void>;
}

const ChurchContext = createContext<ChurchContextValue>({
  memberships: [],
  activeChurch: null,
  switchChurch: () => {},
  refreshMemberships: async () => {},
});

export function ChurchProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [memberships, setMemberships] = useState<ApprovedMembership[]>([]);
  const [activeChurch, setActiveChurch] = useState<ChurchSummary | null>(null);

  const refreshMemberships = useCallback(async () => {
    if (!user) {
      setMemberships([]);
      setActiveChurch(null);
      return;
    }
    try {
      const res = await apiFetch<{ memberships: ApprovedMembership[] }>(
        '/api/churches/my-memberships?approved=true'
      );
      const list = res.memberships || [];
      setMemberships(list);
      const primary = list.find((m) => m.membershipType === 'PRIMARY') || list[0];
      setActiveChurch(primary ? primary.church : null);
    } catch {
      setMemberships([]);
    }
  }, [user]);

  useEffect(() => {
    refreshMemberships();
  }, [refreshMemberships]);

  const switchChurch = (churchId: number) => {
    const found = memberships.find((m) => m.church.id === churchId);
    if (found) setActiveChurch(found.church);
  };

  return (
    <ChurchContext.Provider value={{ memberships, activeChurch, switchChurch, refreshMemberships }}>
      {children}
    </ChurchContext.Provider>
  );
}

export function useChurch() {
  return useContext(ChurchContext);
}
