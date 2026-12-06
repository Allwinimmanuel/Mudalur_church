import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, getStoredActiveChurchId, setStoredActiveChurchId } from '../api/client';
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
  membershipNo?: string | null;
  approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' | string;
  church: ChurchSummary;
}

interface ChurchContextValue {
  memberships: ApprovedMembership[];
  allMemberships: ApprovedMembership[];
  activeChurch: ChurchSummary | null;
  switchChurch: (churchId: number) => void;
  refreshMemberships: () => Promise<void>;
}

const ChurchContext = createContext<ChurchContextValue>({
  memberships: [],
  allMemberships: [],
  activeChurch: null,
  switchChurch: () => {},
  refreshMemberships: async () => {},
});

export function ChurchProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [allMemberships, setAllMemberships] = useState<ApprovedMembership[]>([]);
  const [memberships, setMemberships] = useState<ApprovedMembership[]>([]);
  const [activeChurch, setActiveChurch] = useState<ChurchSummary | null>(null);

  const refreshMemberships = useCallback(async () => {
    if (!user) {
      setAllMemberships([]);
      setMemberships([]);
      setActiveChurch(null);
      return;
    }
    try {
      const res = await apiFetch<{ memberships: ApprovedMembership[] }>(
        '/api/churches/my-memberships'
      );
      const all = res.memberships || [];
      const approved = all.filter((m) => m.approvalStatus === 'APPROVED');
      setAllMemberships(all);
      setMemberships(approved);
      const savedId = await getStoredActiveChurchId();
      const restored = savedId ? approved.find((m) => m.church.id === savedId) : undefined;
      const primary = restored || approved.find((m) => m.membershipType === 'PRIMARY') || approved[0];
      setActiveChurch(primary ? primary.church : null);
    } catch {
      setAllMemberships([]);
      setMemberships([]);
    }
  }, [user]);

  useEffect(() => {
    refreshMemberships();
  }, [refreshMemberships]);

  const switchChurch = (churchId: number) => {
    const found = memberships.find(
      (m) => m.church.id === churchId && m.approvalStatus === 'APPROVED'
    );
    if (found) {
      setActiveChurch(found.church);
      void setStoredActiveChurchId(churchId);
    }
  };

  return (
    <ChurchContext.Provider
      value={{ memberships, allMemberships, activeChurch, switchChurch, refreshMemberships }}
    >
      {children}
    </ChurchContext.Provider>
  );
}

export function useChurch() {
  return useContext(ChurchContext);
}
