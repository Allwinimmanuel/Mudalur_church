'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { User, Phone, MapPin, LogOut, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { AppCard } from '@/components/ui/AppCard';
import { LoadingState, ErrorState } from '@/components/ui/StateCards';

interface MemberProfile {
  id: number;
  fullName: string;
  phone?: string;
  role?: string;
  member?: {
    memberCode?: string;
    village?: string;
    address?: string;
    gender?: string;
    status?: string;
  };
}

export default function MemberProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<MemberProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data);
        setLoading(false);
      })
      .catch(() => {
        setError('Please log in to view your profile.');
        setLoading(false);
      });
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <PageHeader
        title="My Profile"
        subtitle="Member details & account information"
        backHref="/member"
        backLabel="Member Hub"
        icon={<User className="w-6 h-6 text-[#D4AF37]" />}
      />

      <div className="max-w-3xl mx-auto px-4 mt-6 space-y-5">
        {loading && <LoadingState message="Loading your profile..." />}
        {error && <ErrorState message={error} onRetry={() => router.push('/login')} />}

        {!loading && !error && user && (
          <>
            <AppCard title={user.fullName} subtitle={user.member?.memberCode ? `Member ID: ${user.member.memberCode}` : 'Church Member'}>
              <div className="space-y-3 text-sm text-slate-700">
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#1D4E89]" />
                  <span>{user.phone || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-[#1D4E89]" />
                  <span>{user.member?.address || user.member?.village || 'Mudalur'}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Status: {user.member?.status || 'ACTIVE'}</span>
                </div>
              </div>
            </AppCard>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-sm border border-red-200 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
