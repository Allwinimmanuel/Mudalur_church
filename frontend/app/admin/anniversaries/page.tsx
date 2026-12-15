'use client';

import React, { useEffect, useState, useCallback } from 'react';

import { API_ORIGIN } from '@/lib/apiConfig';

const API_URL = API_ORIGIN;

async function compressToSmallJpeg(file: File, maxDim = 240, quality = 0.45): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas unavailable'));
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
    img.src = url;
  });
}

interface MemberRow {
  id: number;
  fullName: string;
  spouseName?: string | null;
  phone?: string | null;
  weddingAnniversary?: string | null;
  status: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminAnniversariesPage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [selMemberId, setSelMemberId] = useState('');
  const [annivInput, setAnnivInput] = useState('');
  const [spouseInput, setSpouseInput] = useState('');
  const [photoData, setPhotoData] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [submissions, setSubmissions] = useState<Array<{ id: number; memberId: number; memberName: string; phone?: string; isMarried?: boolean; spouseName?: string; weddingAnniversary?: string; couplePhoto?: string | null }>>([]);
  const [reviewReason, setReviewReason] = useState<Record<number, string>>({});
  const [viewMember, setViewMember] = useState<MemberRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const all: MemberRow[] = [];
      let page = 1;
      while (true) {
        const res = await fetch(`${API_URL}/api/members?page=${page}&limit=200`, { headers: getHeaders() });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || data.message || 'Failed to load members');
        const batch: MemberRow[] = Array.isArray(data) ? data : data.members || data.items || [];
        all.push(...batch);
        const total = data.total ?? all.length;
        if (all.length >= total || batch.length === 0) break;
        page += 1;
      }
      setMembers(all);
      fetch(`${API_URL}/api/members/celebrations/submissions`, { headers: getHeaders() })
        .then((r) => (r.ok ? r.json() : { submissions: [] }))
        .then((d) => {
          const list = Array.isArray(d.submissions) ? d.submissions : [];
          setSubmissions(list.filter((s: { category?: string; isMarried?: boolean; weddingAnniversary?: string }) => s.category === 'ANNIVERSARY' || (!s.category && (s.isMarried || s.weddingAnniversary))));
        })
        .catch(() => setSubmissions([]));
    } catch (e: any) {
      setError(e.message || 'Failed to load anniversaries');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const getAnnivDate = (m: MemberRow & { anniversary?: { anniversaryDate?: string | null; spouseName?: string | null; couplePhoto?: string | null } | null }) =>
    m.anniversary?.anniversaryDate || m.weddingAnniversary || null;
  const getSpouseName = (m: MemberRow & { anniversary?: { spouseName?: string | null } | null }) =>
    m.anniversary?.spouseName || m.spouseName || null;
  const getCouplePhoto = (m: MemberRow & { anniversary?: { couplePhoto?: string | null } | null; profilePhoto?: string | null }) =>
    m.anniversary?.couplePhoto || m.profilePhoto || null;

  const parseDate = (isoStr: string) => {
    const [, m, d] = isoStr.slice(0, 10).split('-').map(Number);
    return { month: m, day: d };
  };

  const istToday = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [, todayMonth, todayDay] = istToday.split('-').map(Number);

  const withAnniv = members.filter((m) => {
    const d = getAnnivDate(m);
    return Boolean(d) && !Number.isNaN(new Date(d!).getTime());
  });
  const withoutAnniv = members.filter((m) => !getAnnivDate(m));

  const todays = withAnniv.filter((m) => {
    const { month, day } = parseDate(getAnnivDate(m)!);
    return month === todayMonth && day === todayDay;
  });

  const thisMonth = withAnniv.filter((m) => parseDate(getAnnivDate(m)!).month === todayMonth);

  const filtered = withAnniv.filter((m) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!m.fullName.toLowerCase().includes(q) && !(getSpouseName(m) || '').toLowerCase().includes(q)) return false;
    }
    if (monthFilter && parseDate(getAnnivDate(m)!).month !== Number(monthFilter)) return false;
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Wedding Anniversary Management</h1>
        <p className="text-sm text-slate-600">Track today&apos;s and monthly wedding anniversaries</p>
      </header>

      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Today&apos;s Anniversaries</div><div className="text-2xl font-bold text-indigo-700">{todays.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">This Month</div><div className="text-2xl font-bold text-emerald-700">{thisMonth.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">With Anniversary</div><div className="text-2xl font-bold">{withAnniv.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Missing Date</div><div className="text-2xl font-bold text-amber-600">{withoutAnniv.length}</div></div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 text-gray-900">
        <div className="font-semibold text-sm text-gray-900">Pending Member Anniversary Submissions ({submissions.length})</div>
        {submissions.length === 0 ? (
          <div className="text-xs text-gray-500">No pending anniversary submissions.</div>
        ) : (
          <div className="space-y-2">
            {submissions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex items-center gap-3">
                  {s.couplePhoto ? (
                    <img src={s.couplePhoto} alt={s.memberName} className="w-10 h-10 rounded-full object-contain bg-slate-100 border border-slate-300" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                      {s.memberName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="text-xs space-y-0.5">
                    <div className="font-semibold text-gray-900">{s.memberName} {s.phone ? `(${s.phone})` : ''}</div>
                    <div className="text-gray-600">
                      {s.spouseName ? `Spouse: ${s.spouseName} • ` : ''}
                      {s.weddingAnniversary ? `Wedding: ${s.weddingAnniversary}` : 'Married'}
                      {s.couplePhoto ? (
                        <span className="ml-2 inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">✅ Couple Photo Uploaded</span>
                      ) : (
                        <span className="ml-2 inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">No Couple Photo</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Reason (for reject/correction)"
                    value={reviewReason[s.id] || ''}
                    onChange={(e) => setReviewReason((p) => ({ ...p, [s.id]: e.target.value }))}
                    className="border rounded px-2 py-1 text-xs text-gray-900"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`${API_URL}/api/members/celebrations/submissions/${s.id}/review`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', ...getHeaders() },
                        body: JSON.stringify({ decision: 'APPROVE' }),
                      });
                      setSubmissions((prev) => prev.filter((x) => x.id !== s.id));
                      load();
                    }}
                    className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const reason = reviewReason[s.id]?.trim() || 'Please correct your anniversary details';
                      await fetch(`${API_URL}/api/members/celebrations/submissions/${s.id}/review`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', ...getHeaders() },
                        body: JSON.stringify({ decision: 'CORRECTION_REQUESTED', reason }),
                      });
                      setSubmissions((prev) => prev.filter((x) => x.id !== s.id));
                    }}
                    className="px-2.5 py-1 rounded bg-amber-600 text-white text-xs font-medium hover:bg-amber-700"
                  >
                    Request Correction
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const reason = reviewReason[s.id]?.trim() || 'Rejected by Admin';
                      await fetch(`${API_URL}/api/members/celebrations/submissions/${s.id}/review`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', ...getHeaders() },
                        body: JSON.stringify({ decision: 'REJECT', reason }),
                      });
                      setSubmissions((prev) => prev.filter((x) => x.id !== s.id));
                    }}
                    className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!selMemberId || !annivInput) return;
          setSaving(true);
          setSaveMsg('');
          try {
            const res = await fetch(`${API_URL}/api/members/${selMemberId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', ...getHeaders() },
              body: JSON.stringify({
                weddingAnniversary: annivInput,
                ...(spouseInput.trim() ? { spouseName: spouseInput.trim() } : {}),
                ...(photoData ? { couplePhoto: photoData } : {}),
              }),
            });
            if (!res.ok) throw new Error('Failed to save anniversary');
            setSaveMsg('Wedding anniversary & couple photo saved!');
            setAnnivInput('');
            setSpouseInput('');
            setPhotoData('');
            load();
          } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to save anniversary');
          } finally {
            setSaving(false);
          }
        }}
        className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 text-gray-900"
      >
        <div className="font-semibold text-sm text-gray-900">Add / Update Wedding Anniversary &amp; Couple Photo</div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          <select value={selMemberId} onChange={(e) => setSelMemberId(e.target.value)} required className="border rounded px-3 py-1.5 text-sm text-gray-900">
            <option value="">Select Member...</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.fullName}</option>
            ))}
          </select>
          <input type="text" placeholder="Spouse Name" value={spouseInput} onChange={(e) => setSpouseInput(e.target.value)} className="border rounded px-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-500" />
          <input type="date" value={annivInput} onChange={(e) => setAnnivInput(e.target.value)} required className="border rounded px-3 py-1.5 text-sm text-gray-900" />
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-slate-400 bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-black cursor-pointer">
            <span>📷 {photoData ? 'Couple Photo Selected ✓' : 'Upload Couple Photo'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const dataUrl = await compressToSmallJpeg(f, 240, 0.45);
                  setPhotoData(dataUrl);
                } catch {
                  setError('Failed to compress couple photo');
                }
              }}
              className="hidden"
            />
          </label>
          <button type="submit" disabled={saving} className="bg-slate-900 text-white rounded px-3 py-1.5 text-sm font-medium">
            {saving ? 'Saving...' : 'Save Anniversary'}
          </button>
        </div>
        {saveMsg ? <div className="text-xs text-emerald-700 font-medium">{saveMsg}</div> : null}
      </form>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2 text-gray-900">
        <input placeholder="Search couple or spouse name..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-500 flex-1 min-w-[200px]" />
        <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="border rounded px-3 py-1.5 text-sm text-gray-900">
          <option value="">All Months</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>Month {m}</option>
          ))}
        </select>
        <button type="button" onClick={() => { setSearch(''); setMonthFilter(''); }} className="px-3 py-1.5 border rounded text-sm text-gray-900">Clear</button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading anniversaries...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No anniversaries match the current filters.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Member</th>
                <th className="text-left px-4 py-2.5">Spouse</th>
                <th className="text-left px-4 py-2.5">Anniversary Date</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => {
                const coupleImg = getCouplePhoto(m);
                return (
                  <tr key={m.id} className="border-t border-slate-100 text-black">
                    <td className="px-4 py-2.5 font-medium flex items-center gap-2.5">
                      {coupleImg ? (
                        <img src={coupleImg} alt={m.fullName} className="w-9 h-9 rounded-full object-contain bg-slate-100 border border-slate-300" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-700">
                          {m.fullName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span>{m.fullName}</span>
                    </td>
                    <td className="px-4 py-2.5">{getSpouseName(m) || '—'}</td>
                    <td className="px-4 py-2.5">{getAnnivDate(m)!.slice(0, 10)}</td>
                    <td className="px-4 py-2.5">{m.status}</td>
                    <td className="px-4 py-2.5 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setViewMember(m)}
                        className="px-2 py-1 rounded bg-slate-100 text-slate-800 text-xs font-medium hover:bg-slate-200"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelMemberId(String(m.id));
                          setSpouseInput(getSpouseName(m) || '');
                          setAnnivInput(getAnnivDate(m)!.slice(0, 10));
                          setPhotoData(coupleImg || '');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Remove wedding anniversary for ${m.fullName}?`)) return;
                          await fetch(`${API_URL}/api/members/${m.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json', ...getHeaders() },
                            body: JSON.stringify({ weddingAnniversary: null, spouseName: null }),
                          });
                          load();
                        }}
                        className="px-2 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {viewMember ? (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setViewMember(null)}>
          <div className="bg-white rounded-xl p-5 max-w-sm w-full space-y-3 text-gray-900" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3">
              {getCouplePhoto(viewMember) ? (
                <img src={getCouplePhoto(viewMember)!} alt={viewMember.fullName} className="w-20 h-20 rounded-full object-contain bg-slate-100 border border-slate-300" />
              ) : (
                <div className="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center text-xl font-bold text-slate-700">
                  {viewMember.fullName.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="font-bold text-base">{viewMember.fullName}</div>
                <div className="text-xs text-gray-600">Spouse: {getSpouseName(viewMember) || '—'}</div>
                <div className="text-xs text-gray-700 mt-1">Anniversary: {getAnnivDate(viewMember)?.slice(0, 10) || '—'}</div>
              </div>
            </div>
            <button type="button" onClick={() => setViewMember(null)} className="w-full py-1.5 rounded bg-slate-900 text-white text-sm font-medium">
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
