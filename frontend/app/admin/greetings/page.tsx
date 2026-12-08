'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface Campaign {
  id: number;
  eventName: string;
  message: string;
  posterUrl?: string | null;
  status: string;
  sentAt?: string | null;
  createdAt: string;
  counts?: { sent: number; failed: number; pending: number };
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminGreetingsPage() {
  const [eventName, setEventName] = useState('');
  const [generating, setGenerating] = useState(false);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const [editMessage, setEditMessage] = useState('');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadCampaigns = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/greetings/campaigns`, { headers: getHeaders() });
      const data = await res.json();
      if (res.ok) setCampaigns(data.campaigns || []);
    } catch {
      // ignore initial load error
    }
  }, []);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim()) return;
    setGenerating(true);
    setError('');
    setStatusMsg('');
    try {
      const res = await fetch(`${API_URL}/api/greetings/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ eventName: eventName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate poster');
      setActiveCampaign(data.campaign);
      setEditMessage(data.campaign.message);
      setStatusMsg('Poster and greeting generated. Review and click Send to All Members.');
      void loadCampaigns();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleSend = async (campaignId: number) => {
    if (!window.confirm('Send this greeting and poster to all APPROVED & ACTIVE members of this church?')) return;
    setSendingId(campaignId);
    setError('');
    setStatusMsg('');
    try {
      if (activeCampaign?.id === campaignId && editMessage.trim() !== activeCampaign.message) {
        await fetch(`${API_URL}/api/greetings/campaigns/${campaignId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...getHeaders() },
          body: JSON.stringify({ message: editMessage.trim() }),
        });
      }
      const res = await fetch(`${API_URL}/api/greetings/campaigns/${campaignId}/send`, {
        method: 'POST',
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send campaign');
      setStatusMsg(`Campaign ${data.campaign.status}: ${data.sentCount} sent, ${data.failedCount} failed.`);
      setActiveCampaign(data.campaign);
      void loadCampaigns();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Greetings & AI Poster Studio</h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter any festival or church occasion name to generate an AI poster and greeting, then send to all connected members.
        </p>
      </div>

      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-sm">{error}</div>}
      {statusMsg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm">{statusMsg}</div>}

      <form onSubmit={handleGenerate} className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-center">
        <input
          required
          value={eventName}
          onChange={(e) => setEventName(e.target.value)}
          placeholder="Enter event name (e.g. Christmas, Easter, Palm Sunday, Harvest Festival)"
          className="flex-1 min-w-[240px] border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
        />
        <button
          type="submit"
          disabled={generating}
          className="px-4 py-2 bg-[#0B1F3A] text-white rounded-lg text-sm font-semibold disabled:opacity-50"
        >
          {generating ? 'Generating Poster...' : 'Generate Poster & Greeting'}
        </button>
      </form>

      {activeCampaign && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <div className="text-xs font-semibold text-slate-500 mb-2">GENERATED POSTER PREVIEW</div>
            {activeCampaign.posterUrl ? (
              <img src={activeCampaign.posterUrl} alt={activeCampaign.eventName} className="w-full max-w-xs rounded-xl border border-slate-200 shadow" />
            ) : (
              <div className="p-6 bg-slate-50 border rounded-xl text-xs text-slate-500">No poster image</div>
            )}
          </div>
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-500">GREETING MESSAGE (EDITABLE)</div>
            <textarea
              rows={5}
              value={editMessage}
              onChange={(e) => setEditMessage(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-900"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={sendingId === activeCampaign.id}
                onClick={() => handleSend(activeCampaign.id)}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {sendingId === activeCampaign.id ? 'Sending...' : 'Send to All Members'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
        <h2 className="text-base font-bold text-[#0B1F3A]">Campaign History & Delivery Reports</h2>
        {campaigns.length === 0 ? (
          <p className="text-xs text-slate-500">No greeting campaigns yet.</p>
        ) : (
          <div className="space-y-2">
            {campaigns.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3 border border-slate-100 rounded-lg bg-slate-50 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{c.eventName}</div>
                  <div className="text-xs text-slate-500">
                    Status: <strong>{c.status}</strong> • Sent: {c.counts?.sent ?? 0} • Failed: {c.counts?.failed ?? 0}
                  </div>
                </div>
                {(c.status === 'GENERATED' || c.status === 'PARTIALLY_SENT' || c.status === 'FAILED') && (
                  <button
                    type="button"
                    disabled={sendingId === c.id}
                    onClick={() => handleSend(c.id)}
                    className="px-3 py-1.5 text-xs bg-[#0B1F3A] text-white rounded-lg font-medium disabled:opacity-50"
                  >
                    {c.status === 'GENERATED' ? 'Send to All Members' : 'Retry Failed'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
