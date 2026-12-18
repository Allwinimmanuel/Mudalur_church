'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { API_ORIGIN } from '@/lib/apiConfig';

const API_URL = API_ORIGIN;

interface Department {
  id: number;
  name: string;
  description?: string | null;
  isActive: boolean;
}

interface DepartmentMeta {
  schedule: string;
  leaders: string;
  reports: Array<{ title: string; date: string; summary: string; photoUrl?: string }>;
}

interface MembershipRow {
  id: number;
  departmentId: number;
  memberId: number;
  role?: string | null;
  member?: { id: number; fullName: string; phone?: string | null };
  department?: { id: number; name: string };
}

interface MemberRow {
  id: number;
  fullName: string;
  phone?: string | null;
  status: string;
}

const DEFAULT_MINISTRIES = [
  "Youth Men's Fellowship (வாலிபர் ஆண்கள் ஐக்கிய சங்கம்)",
  "Youth Women's Fellowship (வாலிபர் பெண்கள் ஐக்கிய சங்கம்)",
  "Men's Fellowship (ஆண்கள் ஐக்கிய சங்கம்)",
  "Women's Fellowship (பெண்கள் ஐக்கிய சங்கம்)",
  'Sunday School (சண்டே கிளாஸ்)',
  'Choir',
  'Melonmarainadu Ministry',
  'VBS',
];

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

function parseMeta(description?: string | null): DepartmentMeta {
  if (!description) return { schedule: '', leaders: '', reports: [] };
  try {
    const parsed = JSON.parse(description);
    if (parsed && typeof parsed === 'object') {
      return {
        schedule: String(parsed.schedule || ''),
        leaders: String(parsed.leaders || ''),
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      };
    }
  } catch {
    // Plain text fallback
  }
  return { schedule: description, leaders: '', reports: [] };
}

async function compressImageFile(file: File, maxDim = 800, quality = 0.65): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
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
      if (!ctx) {
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Compression failed'))),
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };
    img.src = objectUrl;
  });
}

export default function AdminVolunteersPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewTab, setViewTab] = useState<'GROUPS' | 'MESSAGES' | 'MEMBERS'>('GROUPS');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 5000);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [scheduleInput, setScheduleInput] = useState('');
  const [leadersInput, setLeadersInput] = useState('');

  const [newDeptName, setNewDeptName] = useState('');
  const [assignMemberId, setAssignMemberId] = useState('');
  const [assignRole, setAssignRole] = useState('Volunteer');

  const [reportTitle, setReportTitle] = useState('');
  const [reportDate, setReportDate] = useState('');
  const [reportSummary, setReportSummary] = useState('');
  const [reportPhotoUrl, setReportPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [groupMsgTitle, setGroupMsgTitle] = useState('');
  const [groupMsgBody, setGroupMsgBody] = useState('');
  const [sendingGroupMsg, setSendingGroupMsg] = useState(false);
  const [joinRequests, setJoinRequests] = useState<Array<{ id: number; memberName: string; phone: string; departmentName: string }>>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [deptRes, memShipRes, memRes] = await Promise.all([
        fetch(`${API_URL}/api/volunteers/departments`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/volunteers/memberships`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/members?limit=200`, { headers: getHeaders() }),
      ]);
      const deptData = await deptRes.json();
      const memShipData = await memShipRes.json();
      const memData = await memRes.json();

      if (deptRes.ok) setDepartments(deptData.departments || []);
      if (memShipRes.ok) setMemberships(memShipData.memberships || []);
      if (memRes.ok) setMembers(Array.isArray(memData) ? memData : memData.members || memData.items || []);
      fetch(`${API_URL}/api/volunteers/join-requests`, { headers: getHeaders() })
        .then((r) => (r.ok ? r.json() : { requests: [] }))
        .then((d) => setJoinRequests(d.requests || []))
        .catch(() => setJoinRequests([]));
    } catch (e: any) {
      setError(e.message || 'Failed to load ministry data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openDeptEditor = (d: Department) => {
    setSelectedDept(d);
    const meta = parseMeta(d.description);
    setScheduleInput(meta.schedule);
    setLeadersInput(meta.leaders);
    setReportTitle('');
    setReportDate('');
    setReportSummary('');
    setReportPhotoUrl('');
  };

  const handleInitDefaults = async () => {
    setError('');
    setMessage('');
    let created = 0;
    const existingNames = new Set(departments.map((d) => d.name.toLowerCase()));
    for (const name of DEFAULT_MINISTRIES) {
      if (existingNames.has(name.toLowerCase())) continue;
      const res = await fetch(`${API_URL}/api/volunteers/departments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({
          name,
          description: JSON.stringify({ schedule: 'Weekly schedule TBD', leaders: 'Leader TBD', reports: [] }),
        }),
      });
      if (res.ok) created++;
    }
    setMessage(created > 0 ? `Initialized ${created} ministry group(s).` : 'All 7 default ministry groups already exist.');
    loadAll();
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    setError('');
    setMessage('');
    const res = await fetch(`${API_URL}/api/volunteers/departments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({
        name: newDeptName.trim(),
        description: JSON.stringify({ schedule: '', leaders: '', reports: [] }),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to create ministry group');
      return;
    }
    setMessage(`Created ministry group: ${newDeptName.trim()}`);
    setNewDeptName('');
    loadAll();
  };

  const handleSaveDeptDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDept) return;
    setError('');
    setMessage('');
    const currentMeta = parseMeta(selectedDept.description);
    const updatedMeta: DepartmentMeta = {
      schedule: scheduleInput.trim(),
      leaders: leadersInput.trim(),
      reports: currentMeta.reports,
    };
    const res = await fetch(`${API_URL}/api/volunteers/departments/${selectedDept.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ description: JSON.stringify(updatedMeta) }),
    });
    if (!res.ok) {
      setError('Failed to save schedule & leaders');
      return;
    }
    setMessage(`Saved schedule & leaders for ${selectedDept.name}`);
    loadAll();
  };

  const handleReportPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const blob = await compressImageFile(file, 800, 0.65);
      const fd = new FormData();
      fd.append('photo', blob, `ministry-${Date.now()}.jpg`);
      const res = await fetch(`${API_URL}/api/announcements/photo`, {
        method: 'POST',
        headers: getHeaders(),
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Photo upload failed');
      setReportPhotoUrl(data.url);
    } catch (err: any) {
      setError(err.message || 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDept || !reportTitle.trim()) return;
    setError('');
    setMessage('');
    const currentMeta = parseMeta(selectedDept.description);
    const updatedMeta: DepartmentMeta = {
      schedule: scheduleInput.trim() || currentMeta.schedule,
      leaders: leadersInput.trim() || currentMeta.leaders,
      reports: [
        {
          title: reportTitle.trim(),
          date: reportDate.trim() || new Date().toISOString().slice(0, 10),
          summary: reportSummary.trim(),
          photoUrl: reportPhotoUrl || undefined,
        },
        ...currentMeta.reports,
      ],
    };
    const res = await fetch(`${API_URL}/api/volunteers/departments/${selectedDept.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ description: JSON.stringify(updatedMeta) }),
    });
    if (!res.ok) {
      setError('Failed to add past event report');
      return;
    }
    setMessage(`Added past event report to ${selectedDept.name}`);
    setReportTitle('');
    setReportDate('');
    setReportSummary('');
    setReportPhotoUrl('');
    setSelectedDept({ ...selectedDept, description: JSON.stringify(updatedMeta) });
    loadAll();
  };

  const handleAssignVolunteer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDept || !assignMemberId) return;
    setError('');
    setMessage('');
    const res = await fetch(`${API_URL}/api/volunteers/memberships`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({
        departmentId: selectedDept.id,
        memberId: Number(assignMemberId),
        role: assignRole.trim() || 'Volunteer',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to assign volunteer');
      return;
    }
    setMessage('Volunteer assigned to ministry group.');
    setAssignMemberId('');
    loadAll();
  };

  const handleRemoveVolunteer = async (membershipId: number) => {
    const res = await fetch(`${API_URL}/api/volunteers/memberships/${membershipId}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    if (res.ok) {
      setMessage('Removed volunteer from group.');
      loadAll();
    }
  };

  const handleSendGroupMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDept || !groupMsgTitle.trim() || !groupMsgBody.trim()) return;
    setSendingGroupMsg(true);
    setError('');
    setMessage('');
    try {
      const createRes = await fetch(`${API_URL}/api/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({
          title: `[${selectedDept.name}] ${groupMsgTitle.trim()}`,
          content: groupMsgBody.trim(),
          category: 'MINISTRY',
          targetAudience: `GROUP:${selectedDept.id}`,
        }),
      });
      const created = await createRes.json();
      if (!createRes.ok) throw new Error(created.error || 'Failed to create group message');

      const pubRes = await fetch(`${API_URL}/api/announcements/${created.id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
      });
      const pubData = await pubRes.json();
      if (!pubRes.ok) throw new Error(pubData.error || 'Failed to send group notification');

      const newMsgItem = {
        deptId: selectedDept.id,
        deptName: selectedDept.name,
        title: groupMsgTitle.trim(),
        body: groupMsgBody.trim(),
        sentAt: new Date().toISOString(),
      };
      try {
        const prevLocal = JSON.parse(localStorage.getItem('ministry_sent_messages') || '[]');
        localStorage.setItem('ministry_sent_messages', JSON.stringify([newMsgItem, ...prevLocal].slice(0, 50)));
      } catch {}
      const currentMeta = parseMeta(selectedDept.description);
      const nextMessages = [
        { title: groupMsgTitle.trim(), body: groupMsgBody.trim(), sentAt: newMsgItem.sentAt },
        ...((currentMeta as any).messages || []),
      ];
      const nextDesc = JSON.stringify({ ...currentMeta, messages: nextMessages });
      await fetch(`${API_URL}/api/volunteers/departments/${selectedDept.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ name: selectedDept.name, description: nextDesc }),
      }).catch(() => {});
      setSelectedDept({ ...selectedDept, description: nextDesc });
      void loadAll();

      setMessage(`Sent message to ${selectedDept.name} (${pubData.notified ?? 0} member(s) notified).`);
      setGroupMsgTitle('');
      setGroupMsgBody('');
    } catch (err: any) {
      setError(err.message || 'Failed to send group message');
    } finally {
      setSendingGroupMsg(false);
    }
  };

  const filteredMemberships = memberships.filter((m) => {
    if (deptFilter && String(m.departmentId) !== deptFilter) return false;
    if (search.trim() && !m.member?.fullName?.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-black">Ministry Works (ஊழியங்கள்)</h1>
          <p className="text-sm text-black">Manage Choir, Sunday School, Melonmarainadu Ministry, Youth, Men&apos;s &amp; Women&apos;s Fellowship, VBS, schedules, leaders, volunteers &amp; past event reports.</p>
        </div>
        <button
          type="button"
          onClick={handleInitDefaults}
          className="px-4 py-2 bg-[#0B1F3A] text-white rounded-lg text-sm font-semibold"
        >
          Initialize 7 Default Ministries
        </button>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded text-sm font-medium">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded text-sm font-medium">{error}</div>}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { key: 'GROUPS', label: 'Ministry Groups' },
            { key: 'MESSAGES', label: 'Published Messages' },
            { key: 'MEMBERS', label: 'Volunteer Members' },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setViewTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              viewTab === t.key ? 'bg-[#0B1F3A] text-white' : 'bg-white border border-slate-300 text-black hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-300">
          <div className="text-xs font-semibold text-black">Ministry Groups</div>
          <div className="text-2xl font-bold text-black">{departments.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-300">
          <div className="text-xs font-semibold text-black">Assigned Volunteers</div>
          <div className="text-2xl font-bold text-emerald-700">{memberships.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-300 col-span-2 md:col-span-1">
          <form onSubmit={handleCreateDept} className="flex gap-2">
            <input
              placeholder="New ministry group name..."
              value={newDeptName}
              onChange={(e) => setNewDeptName(e.target.value)}
              className="border border-slate-300 rounded px-2.5 py-1.5 text-sm text-black placeholder:text-slate-600 flex-1"
            />
            <button type="submit" className="px-3 py-1.5 bg-[#0B1F3A] text-white rounded text-xs font-semibold">Add</button>
          </form>
        </div>
      </div>

      {/* Ministry Groups Grid */}
      {joinRequests.length > 0 && (
        <div className="bg-white p-4 rounded-xl border border-amber-300 space-y-2 text-black">
          <div className="font-semibold text-sm text-black">Pending Ministry Join Requests ({joinRequests.length})</div>
          <div className="space-y-2">
            {joinRequests.map((jr) => (
              <div key={jr.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-xs">
                <div>
                  <span className="font-semibold">{jr.memberName}</span> {jr.phone ? `(${jr.phone})` : ''} → <span className="font-semibold">{jr.departmentName}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`${API_URL}/api/volunteers/join-requests/${jr.id}/review`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', ...getHeaders() },
                        body: JSON.stringify({ decision: 'APPROVE' }),
                      });
                      setJoinRequests((prev) => prev.filter((x) => x.id !== jr.id));
                      loadAll();
                    }}
                    className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`${API_URL}/api/volunteers/join-requests/${jr.id}/review`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', ...getHeaders() },
                        body: JSON.stringify({ decision: 'REJECT' }),
                      });
                      setJoinRequests((prev) => prev.filter((x) => x.id !== jr.id));
                    }}
                    className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {viewTab === 'GROUPS' && (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map((d) => {
          const meta = parseMeta(d.description);
          const count = memberships.filter((m) => m.departmentId === d.id).length;
          return (
            <div key={d.id} className="bg-white p-4 rounded-xl border border-slate-300 space-y-2 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-black">{d.name}</h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-black font-semibold">{count} volunteers</span>
                </div>
                <p className="text-xs text-black"><strong>Schedule:</strong> {meta.schedule || 'Not set'}</p>
                <p className="text-xs text-black"><strong>Leaders:</strong> {meta.leaders || 'Not set'}</p>
                <p className="text-xs text-black"><strong>Past Event Reports:</strong> {meta.reports.length}</p>
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => openDeptEditor(d)}
                  className="flex-1 px-3 py-1.5 bg-slate-900 text-white rounded text-xs font-semibold"
                >
                  Manage &amp; Send Message
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`Delete "${d.name}"?`)) return;
                    try {
                      const res = await fetch(`${API_URL}/api/volunteers/departments/${d.id}`, {
                        method: 'DELETE',
                        headers: getHeaders(),
                      });
                      if (!res.ok) throw new Error('Failed to delete group');
                      setMessage(`Deleted ministry group "${d.name}".`);
                      void loadAll();
                    } catch (err: any) {
                      setError(err.message || 'Failed to delete group');
                    }
                  }}
                  className="px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 rounded text-xs font-semibold border border-red-200"
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Selected Ministry Group Editor Modal */}
      {selectedDept && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto" onClick={() => setSelectedDept(null)}>
          <div className="bg-white p-5 rounded-xl border-2 border-[#0B1F3A] space-y-5 text-black max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-black">Manage: {selectedDept.name}</h2>
            <button type="button" onClick={() => setSelectedDept(null)} className="px-3 py-1 border border-slate-400 rounded text-xs text-black font-semibold">Close</button>
          </div>

          {/* Send Message / Notification only to this Group */}
          <form onSubmit={handleSendGroupMessage} className="space-y-2 p-3 rounded-lg bg-sky-50 border border-sky-200">
            <h3 className="font-bold text-sm text-black">Send Message / Meeting Notice to {selectedDept.name} Only</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input
                required
                placeholder="Message Title (e.g. Sunday Class Timing) *"
                value={groupMsgTitle}
                onChange={(e) => setGroupMsgTitle(e.target.value)}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
              />
              <input
                required
                placeholder="Message Details *"
                value={groupMsgBody}
                onChange={(e) => setGroupMsgBody(e.target.value)}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={sendingGroupMsg}
              className="px-4 py-2 bg-sky-700 text-white rounded text-sm font-semibold disabled:opacity-60"
            >
              {sendingGroupMsg ? 'Sending...' : 'Send Notification to This Group Only'}
            </button>
          </form>

          {(((parseMeta(selectedDept.description) as any).messages || []).length > 0) && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <h4 className="font-bold text-xs text-black uppercase">Published Messages ({((parseMeta(selectedDept.description) as any).messages || []).length})</h4>
              <div className="space-y-2">
                {((parseMeta(selectedDept.description) as any).messages || []).map((m: { title: string; body: string; sentAt?: string }, idx: number) => (
                  <div key={idx} className="p-2.5 rounded border border-slate-200 bg-slate-50 text-xs text-black">
                    <div className="font-bold">{m.title} {m.sentAt ? `(${String(m.sentAt).slice(0, 10)})` : ''}</div>
                    {m.body ? <div className="mt-0.5 text-slate-700">{m.body}</div> : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        </div>
      )}

      {/* All Published Ministry Messages */}
      {viewTab === 'MESSAGES' && (() => {
        const dbMsgs = departments.flatMap((d) =>
          (((parseMeta(d.description) as any).messages || []) as Array<{ title: string; body: string; sentAt?: string }>).map((m) => ({
            ...m,
            deptName: d.name,
          }))
        );
        let localMsgs: Array<{ deptName: string; title: string; body: string; sentAt?: string }> = [];
        try {
          localMsgs = JSON.parse(localStorage.getItem('ministry_sent_messages') || '[]');
        } catch {}
        const allMsgs = dbMsgs.length > 0 ? dbMsgs : localMsgs;
        const filteredMsgs = allMsgs.filter((m: any) => {
          if (!deptFilter) return true;
          const dept = departments.find((d) => String(d.id) === deptFilter);
          return dept ? m.deptName === dept.name : true;
        });
        if (allMsgs.length === 0) return null;
        return (
          <div className="bg-white p-4 rounded-xl border border-slate-300 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-sm text-black">Published Ministry Messages ({filteredMsgs.length})</h2>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="border border-slate-300 rounded px-2.5 py-1 text-xs text-black bg-white"
              >
                <option value="">All Ministry Groups</option>
                {departments.map((d) => (
                  <option key={d.id} value={String(d.id)}>{d.name}</option>
                ))}
              </select>
            </div>
            {filteredMsgs.length === 0 ? (
              <div className="text-xs text-slate-500 py-2">No messages published for this group yet.</div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
              {filteredMsgs.map((m: any, idx: number) => (
                <div key={idx} className="p-2.5 rounded border border-slate-200 bg-slate-50 text-xs text-black flex justify-between items-start gap-2">
                  <div>
                    <div className="font-bold text-indigo-900">{m.deptName} — {m.title} {m.sentAt ? `(${String(m.sentAt).slice(0, 10)})` : ''}</div>
                    {m.body ? <div className="mt-0.5 text-slate-700">{m.body}</div> : null}
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const newTitle = window.prompt('Edit Message Title:', m.title);
                        if (newTitle === null) return;
                        const newBody = window.prompt('Edit Message Details:', m.body || '');
                        if (newBody === null) return;
                        const updated = localMsgs.map((x) => (x.sentAt === m.sentAt && x.title === m.title ? { ...x, title: newTitle.trim(), body: newBody.trim() } : x));
                        localStorage.setItem('ministry_sent_messages', JSON.stringify(updated));
                        setMessage('Ministry message updated.');
                      }}
                      className="px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-xs font-medium"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = localMsgs.filter((x) => !(x.sentAt === m.sentAt && x.title === m.title));
                        localStorage.setItem('ministry_sent_messages', JSON.stringify(updated));
                        setMessage('Ministry message deleted.');
                      }}
                      className="px-2 py-1 bg-red-50 text-red-700 hover:bg-red-100 rounded text-xs font-medium"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        );
      })()}

      {/* Volunteer Assignments Table */}
      {viewTab === 'MEMBERS' && (
      <>
      <div className="bg-white p-3 rounded-xl border border-slate-300 flex flex-wrap gap-2">
        <input
          placeholder="Search volunteer name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-slate-300 rounded px-3 py-1.5 text-sm flex-1 min-w-[200px] text-black placeholder:text-slate-600"
        />
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="border border-slate-300 rounded px-3 py-1.5 text-sm text-black bg-white"
        >
          <option value="">All Ministry Groups</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <button type="button" onClick={() => { setSearch(''); setDeptFilter(''); }} className="px-3 py-1.5 border border-slate-400 rounded text-sm text-black">Clear</button>
      </div>

      <div className="bg-white rounded-xl border border-slate-300 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-black">Loading ministry volunteers...</div>
        ) : filteredMemberships.length === 0 ? (
          <div className="p-6 text-sm text-black">No volunteers assigned to ministry groups yet.</div>
        ) : (
          <table className="w-full text-sm text-black">
            <thead className="bg-slate-100 text-black">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Volunteer</th>
                <th className="text-left px-4 py-2.5 font-semibold">Ministry Group</th>
                <th className="text-left px-4 py-2.5 font-semibold">Role</th>
                <th className="text-left px-4 py-2.5 font-semibold">Phone</th>
                <th className="text-right px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredMemberships.map((m) => (
                <tr key={m.id} className="border-t border-slate-200">
                  <td className="px-4 py-2.5 font-medium">{m.member?.fullName || `Member #${m.memberId}`}</td>
                  <td className="px-4 py-2.5">{m.department?.name || `Group #${m.departmentId}`}</td>
                  <td className="px-4 py-2.5">{m.role || 'Volunteer'}</td>
                  <td className="px-4 py-2.5">{m.member?.phone || '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => handleRemoveVolunteer(m.id)} className="px-2 py-1 text-xs border border-rose-300 rounded text-rose-700">Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      </>
      )}
    </div>
  );
}
