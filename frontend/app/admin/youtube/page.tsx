'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface LiveConfig {
  channelName: string;
  channelUrl: string;
  channelId: string;
  videoId?: string;
  isLive: boolean;
  scheduledText?: string;
  upcomingStreams?: Array<{ id: string; title: string; date: string; time: string; youtubeUrl: string; isPublished: boolean }>;
  recordings?: Array<{ id: string; title: string; date: string; youtubeUrl: string; isPublished: boolean }>;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminYoutubePage() {
  const [config, setConfig] = useState<LiveConfig>({
    channelName: 'CSI Mudalur Church',
    channelUrl: 'https://www.youtube.com/channel/UClLSO8J6hQHY8X5_OMZDfEA',
    channelId: 'UClLSO8J6hQHY8X5_OMZDfEA',
    videoId: '',
    isLive: false,
    scheduledText: 'Sunday Worship: 10:30 AM',
    upcomingStreams: [],
    recordings: [],
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/live-config/admin`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load live config');
      setConfig((prev) => ({ ...prev, ...data }));
    } catch (e: any) {
      setError(e.message || 'Failed to load YouTube config');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/live-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to save');
      setMessage('YouTube Live configuration saved.');
      loadConfig();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Live &amp; YouTube Management</h1>
          <p className="text-sm text-slate-600">Manage official YouTube channel, live status, and streams</p>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${config.isLive ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>
          {config.isLive ? 'LIVE (Manual)' : 'OFFLINE (Manual)'}
        </span>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      {loading ? (
        <div className="p-6 text-sm text-slate-500">Loading YouTube configuration...</div>
      ) : (
        <form onSubmit={handleSave} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input required placeholder="Channel Name" value={config.channelName} onChange={(e) => setConfig({ ...config, channelName: e.target.value })} className="border rounded px-3 py-2 text-sm" />
            <input required placeholder="Channel URL" value={config.channelUrl} onChange={(e) => setConfig({ ...config, channelUrl: e.target.value })} className="border rounded px-3 py-2 text-sm" />
            <input placeholder="Channel ID" value={config.channelId} onChange={(e) => setConfig({ ...config, channelId: e.target.value })} className="border rounded px-3 py-2 text-sm" />
            <input placeholder="Scheduled Text" value={config.scheduledText || ''} onChange={(e) => setConfig({ ...config, scheduledText: e.target.value })} className="border rounded px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={config.isLive} onChange={(e) => setConfig({ ...config, isLive: e.target.checked })} />
            Currently Live
          </label>
          <button type="submit" className="px-4 py-2 bg-[#0B1F3A] text-white rounded text-sm font-medium">Save Configuration</button>
        </form>
      )}
    </div>
  );
}
