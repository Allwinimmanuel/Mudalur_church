'use client';

import React, { useEffect, useState } from 'react';
import { Cake, Heart } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { AppCard } from '@/components/ui/AppCard';
import { LoadingState, EmptyState, ErrorState } from '@/components/ui/StateCards';

interface WishItem {
  id: number;
  fullName: string;
  dateLabel?: string;
}

export default function MemberCelebrationsPage() {
  const [birthdays, setBirthdays] = useState<WishItem[]>([]);
  const [anniversaries, setAnniversaries] = useState<WishItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/pastoral/public-wishes')
      .then((res) => {
        setBirthdays(res.data?.birthdays ?? []);
        setAnniversaries(res.data?.anniversaries ?? []);
        setLoading(false);
      })
      .catch(() => {
        setError('Unable to load celebrations right now.');
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <PageHeader
        title="Birthdays & Anniversaries"
        subtitle="Church family celebrations"
        backHref="/member"
        backLabel="Member Hub"
        icon={<Cake className="w-6 h-6 text-[#D4AF37]" />}
      />

      <div className="max-w-3xl mx-auto px-4 mt-6 space-y-5">
        {loading && <LoadingState message="Loading celebrations..." />}
        {error && <ErrorState message={error} />}

        {!loading && !error && (
          <>
            <AppCard title={`Birthdays (${birthdays.length})`}>
              {birthdays.length === 0 ? (
                <EmptyState title="No birthdays today" icon={<Cake className="w-6 h-6" />} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {birthdays.map((b) => (
                    <li key={b.id} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-800">{b.fullName}</span>
                      {b.dateLabel && <span className="text-xs text-slate-500">{b.dateLabel}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </AppCard>

            <AppCard title={`Wedding Anniversaries (${anniversaries.length})`}>
              {anniversaries.length === 0 ? (
                <EmptyState title="No anniversaries today" icon={<Heart className="w-6 h-6" />} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {anniversaries.map((a) => (
                    <li key={a.id} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-800">{a.fullName}</span>
                      {a.dateLabel && <span className="text-xs text-slate-500">{a.dateLabel}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </AppCard>
          </>
        )}
      </div>
    </div>
  );
}
