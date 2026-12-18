'use client';

import React, { useEffect, useState, useCallback } from 'react';

import { API_ORIGIN } from '@/lib/apiConfig';
import { getTodayDateStr, validateFutureDateTime } from '@/lib/dateValidation';

const API_URL = API_ORIGIN;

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
    channelUrl: '',
    channelId: '',
    videoId: '',
    isLive: false,
    scheduledText: 'Sunday Worship: 10:30 AM',
    upcomingStreams: [],
    recordings: [],
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 5000);
    return () => clearTimeout(t);
  }, [message]);
  const [error, setError] = useState('');
  const [streamTitle, setStreamTitle] = useState('');
  const [streamDate, setStreamDate] = useState('');
  const [streamTime, setStreamTime] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [editingStreamId, setEditingStreamId] = useState<string | null>(null);
  const [recTitle, setRecTitle] = useState('');
  const [recDate, setRecDate] = useState('');
  const [recTime, setRecTime] = useState('');
  const [recUrl, setRecUrl] = useState('');
  const [editingRecId, setEditingRecId] = useState<string | null>(null);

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
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black">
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
        <>
          <form onSubmit={handleSave} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Church Name *</label>
                <input required placeholder="Church Name" value={config.channelName} onChange={(e) => setConfig({ ...config, channelName: e.target.value })} className="w-full border rounded px-3 py-2 text-sm text-black" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">YouTube Channel Link *</label>
                <input required placeholder="https://www.youtube.com/@..." value={config.channelUrl} onChange={(e) => setConfig({ ...config, channelUrl: e.target.value })} className="w-full border rounded px-3 py-2 text-sm text-black" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Channel ID (Optional)</label>
                <input placeholder="Channel ID" value={config.channelId} onChange={(e) => setConfig({ ...config, channelId: e.target.value })} className="w-full border rounded px-3 py-2 text-sm text-black" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Worship Schedule Text</label>
                <input placeholder="Sunday Worship: 10:30 AM" value={config.scheduledText || ''} onChange={(e) => setConfig({ ...config, scheduledText: e.target.value })} className="w-full border rounded px-3 py-2 text-sm text-black" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-black">
              <input type="checkbox" checked={config.isLive} onChange={(e) => setConfig({ ...config, isLive: e.target.checked })} />
              Currently Live
            </label>
            <button type="submit" className="px-4 py-2 bg-[#0B1F3A] text-white rounded text-sm font-medium">Save Configuration</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <h2 className="font-bold text-base text-black">Upcoming Livestreams (Worship)</h2>
              <input placeholder="Stream Title *" value={streamTitle} onChange={(e) => setStreamTitle(e.target.value)} className="w-full border rounded px-3 py-2 text-sm text-black" />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" min={getTodayDateStr()} value={streamDate} onChange={(e) => setStreamDate(e.target.value)} className="border rounded px-3 py-2 text-sm text-black" />
                <input type="time" value={streamTime} onChange={(e) => setStreamTime(e.target.value)} className="border rounded px-3 py-2 text-sm text-black" />
              </div>
              <input placeholder="YouTube URL *" value={streamUrl} onChange={(e) => setStreamUrl(e.target.value)} className="w-full border rounded px-3 py-2 text-sm text-black" />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (!streamTitle.trim()) { setError('Please enter Stream Title.'); return; }
                    if (!streamDate) { setError('Please select a Date.'); return; }
                    if (!streamUrl.trim()) { setError('Please enter YouTube URL.'); return; }
                    const dtErr = validateFutureDateTime(streamDate, streamTime);
                    if (dtErr) { setError(dtErr); return; }
                    setError('');
                    const updatedList = editingStreamId
                      ? (config.upcomingStreams || []).map((s) =>
                          s.id === editingStreamId
                            ? { ...s, title: streamTitle.trim(), date: streamDate, time: streamTime, youtubeUrl: streamUrl.trim(), isPublished: true }
                            : s
                        )
                      : [
                          { id: String(Date.now()), title: streamTitle.trim(), date: streamDate, time: streamTime, youtubeUrl: streamUrl.trim(), isPublished: true },
                          ...(config.upcomingStreams || []),
                        ];
                    const next = { ...config, upcomingStreams: updatedList };
                    setConfig(next);
                    await fetch(`${API_URL}/api/live-config`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...getHeaders() }, body: JSON.stringify(next) });
                    setStreamTitle(''); setStreamDate(''); setStreamTime(''); setStreamUrl(''); setEditingStreamId(null);
                    setMessage(editingStreamId ? 'Upcoming Worship stream updated.' : 'Upcoming Worship stream published.');
                  }}
                  className="px-4 py-2 bg-[#0B1F3A] text-white rounded text-sm font-medium"
                >
                  {editingStreamId ? 'Update Worship Stream' : 'Add & Publish Worship Stream'}
                </button>
                {editingStreamId && (
                  <button
                    type="button"
                    onClick={() => { setEditingStreamId(null); setStreamTitle(''); setStreamDate(''); setStreamTime(''); setStreamUrl(''); }}
                    className="px-3 py-2 border border-slate-300 rounded text-sm text-black"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <div className="space-y-1.5 pt-2">
                {(config.upcomingStreams || []).map((s) => (
                  <div key={s.id} className="text-xs border rounded p-2 text-black flex justify-between items-center gap-2">
                    <span className="truncate"><strong>{s.title}</strong> ({s.date} {s.time})</span>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStreamId(s.id);
                          setStreamTitle(s.title);
                          setStreamDate(s.date);
                          setStreamTime(s.time || '');
                          setStreamUrl(s.youtubeUrl);
                        }}
                        className="px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs font-medium"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const next = { ...config, upcomingStreams: (config.upcomingStreams || []).filter((x) => x.id !== s.id) };
                          setConfig(next);
                          await fetch(`${API_URL}/api/live-config`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...getHeaders() }, body: JSON.stringify(next) });
                          setMessage('Upcoming Worship stream deleted.');
                        }}
                        className="px-2 py-1 bg-red-50 text-red-700 hover:bg-red-100 rounded text-xs font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <h2 className="font-bold text-base text-black">Previous Recordings (Sermons)</h2>
              <input placeholder="Sermon Title *" value={recTitle} onChange={(e) => setRecTitle(e.target.value)} className="w-full border rounded px-3 py-2 text-sm text-black" />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} className="border rounded px-3 py-2 text-sm text-black" />
                <input type="time" value={recTime} onChange={(e) => setRecTime(e.target.value)} className="border rounded px-3 py-2 text-sm text-black" />
              </div>
              <input placeholder="YouTube Video / Audio URL *" value={recUrl} onChange={(e) => setRecUrl(e.target.value)} className="w-full border rounded px-3 py-2 text-sm text-black" />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (!recTitle.trim()) { setError('Please enter Sermon Title.'); return; }
                    if (!recDate) { setError('Please select a Date.'); return; }
                    if (!recUrl.trim()) { setError('Please enter YouTube Video / Audio URL.'); return; }
                    setError('');
                    const updatedList = editingRecId
                      ? (config.recordings || []).map((r) =>
                          r.id === editingRecId
                            ? { ...r, title: recTitle.trim(), date: recDate, time: recTime, youtubeUrl: recUrl.trim(), isPublished: true }
                            : r
                        )
                      : [
                          { id: String(Date.now()), title: recTitle.trim(), date: recDate, time: recTime, youtubeUrl: recUrl.trim(), isPublished: true },
                          ...(config.recordings || []),
                        ];
                    const next = { ...config, recordings: updatedList };
                    setConfig(next);
                    await fetch(`${API_URL}/api/live-config`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...getHeaders() }, body: JSON.stringify(next) });
                    setRecTitle(''); setRecDate(''); setRecTime(''); setRecUrl(''); setEditingRecId(null);
                    setMessage(editingRecId ? 'Sermon recording updated.' : 'Sermon recording published.');
                  }}
                  className="px-4 py-2 bg-[#0B1F3A] text-white rounded text-sm font-medium"
                >
                  {editingRecId ? 'Update Sermon' : 'Add & Publish Sermon'}
                </button>
                {editingRecId && (
                  <button
                    type="button"
                    onClick={() => { setEditingRecId(null); setRecTitle(''); setRecDate(''); setRecUrl(''); }}
                    className="px-3 py-2 border border-slate-300 rounded text-sm text-black"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <div className="space-y-1.5 pt-2">
                {(config.recordings || []).map((r) => (
                  <div key={r.id} className="text-xs border rounded p-2 text-black flex justify-between items-center gap-2">
                    <span className="truncate"><strong>{r.title}</strong> ({r.date})</span>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecId(r.id);
                          setRecTitle(r.title);
                          setRecDate(r.date);
                          setRecUrl(r.youtubeUrl);
                        }}
                        className="px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs font-medium"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const next = { ...config, recordings: (config.recordings || []).filter((x) => x.id !== r.id) };
                          setConfig(next);
                          await fetch(`${API_URL}/api/live-config`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...getHeaders() }, body: JSON.stringify(next) });
                          setMessage('Sermon recording deleted.');
                        }}
                        className="px-2 py-1 bg-red-50 text-red-700 hover:bg-red-100 rounded text-xs font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
