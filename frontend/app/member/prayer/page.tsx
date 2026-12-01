'use client';

import React, { useEffect, useState } from 'react';
import { HeartHandshake, Send } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { AppCard } from '@/components/ui/AppCard';
import { LoadingState, EmptyState } from '@/components/ui/StateCards';

interface PrayerRequestItem {
  id: number;
  requestText: string;
  status: string;
  isPrivate: boolean;
  createdAt: string;
}

export default function MemberPrayerPage() {
  const [requests, setRequests] = useState<PrayerRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestText, setRequestText] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const loadRequests = () => {
    api
      .get('/prayer-requests')
      .then((res) => {
        setRequests(Array.isArray(res.data) ? res.data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestText.trim()) return;
    setSubmitting(true);
    setMsg('');
    try {
      await api.post('/prayer-requests', { requestText: requestText.trim(), isPrivate });
      setRequestText('');
      setMsg('Prayer request submitted.');
      loadRequests();
    } catch {
      setMsg('Unable to submit prayer request. Please ensure you are logged in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <PageHeader
        title="My Prayer Requests"
        subtitle="Submit private or church prayer requests"
        backHref="/member"
        backLabel="Member Hub"
        icon={<HeartHandshake className="w-6 h-6 text-[#D4AF37]" />}
      />

      <div className="max-w-3xl mx-auto px-4 mt-6 space-y-5">
        <AppCard title="Submit Prayer Request">
          <form onSubmit={handleSubmit} className="space-y-3">
            {msg && <p className="text-sm font-medium text-[#1D4E89]">{msg}</p>}
            <textarea
              required
              rows={3}
              value={requestText}
              onChange={(e) => setRequestText(e.target.value)}
              placeholder="Share your prayer request..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
            />
            <label className="flex items-center gap-2 text-sm text-slate-700 min-h-[44px]">
              <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} className="w-4 h-4" />
              <span>Keep private (visible only to Pastor / Admin)</span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] hover:bg-[#163C6B] text-white text-sm font-semibold transition"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting...' : 'Submit Prayer Request'}</span>
            </button>
          </form>
        </AppCard>

        <AppCard title={`My Submitted Requests (${requests.length})`}>
          {loading ? (
            <LoadingState message="Loading your requests..." />
          ) : requests.length === 0 ? (
            <EmptyState title="No prayer requests yet" description="Your submitted prayer requests will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {requests.map((r) => (
                <div key={r.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {r.status}
                    </span>
                    <span className="text-xs text-slate-400">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">{r.requestText}</p>
                </div>
              ))}
            </div>
          )}
        </AppCard>
      </div>
    </div>
  );
}
