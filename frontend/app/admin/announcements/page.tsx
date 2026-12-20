'use client';

import React, { useEffect, useState, useCallback } from 'react';

import { API_ORIGIN } from '@/lib/apiConfig';
import { validateFutureDateTime, formatTime12h } from '@/lib/dateValidation';

const API_URL = API_ORIGIN;

interface Announcement {
  id: number;
  title: string;
  content: string;
  category?: string;
  isActive: boolean;
  publishedAt?: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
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
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Image compression failed'));
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image for compression'));
    };
    img.src = objectUrl;
  });
}

function extractPhotoUrl(content: string): string | null {
  const match = content.match(/Photo:\s*(https?:\/\/\S+|\/uploads\/\S+)/i);
  return match ? match[1] : null;
}

export default function AdminAnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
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
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'GENERAL' | 'MARRIAGE' | 'DEATH' | 'SPECIAL'>('ALL');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [compressedInfo, setCompressedInfo] = useState('');

  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'GENERAL',
    generalSubType: 'Service Changes',
    photoUrl: '',
    groomName: '',
    brideName: '',
    weddingDateTime: '',
    location: '',
    reception: '',
    memberName: '',
    age: '',
    passingDate: '',
    funeralDateTime: '',
    funeralLocation: '',
    condolence: '',
  });
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [viewing, setViewing] = useState<Announcement | null>(null);
  const [editForm, setEditForm] = useState({ title: '', content: '', isActive: true });

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/announcements`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load announcements');
      setItems(Array.isArray(data) ? data : data.announcements || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load announcements');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingPhoto(true);
    setCompressedInfo('');
    try {
      const compressedBlob = await compressImageFile(file, 800, 0.65);
      const kb = Math.max(1, Math.round(compressedBlob.size / 1024));
      const fd = new FormData();
      fd.append('photo', compressedBlob, `announcement-${Date.now()}.jpg`);

      const res = await fetch(`${API_URL}/api/announcements/photo`, {
        method: 'POST',
        headers: getHeaders(),
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to upload photo');
      setForm((prev) => ({ ...prev, photoUrl: data.url }));
      setCompressedInfo(`Compressed & uploaded (${kb} KB)`);
    } catch (err: any) {
      setError(err.message || 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (form.category === 'MARRIAGE' && form.weddingDateTime) {
      const dtErr = validateFutureDateTime(form.weddingDateTime);
      if (dtErr) { setError(dtErr); return; }
    }
    if (form.category === 'DEATH' && form.funeralDateTime) {
      const dtErr = validateFutureDateTime(form.funeralDateTime);
      if (dtErr) { setError(dtErr); return; }
    }
    try {
      let computedContent = form.content;
      if (form.category === 'GENERAL') {
        computedContent = [
          form.generalSubType ? `[${form.generalSubType}]` : '',
          form.content,
        ].filter(Boolean).join('\n');
      } else if (form.category === 'MARRIAGE') {
        computedContent = [
          'கர்த்தரால் திருமணத்தில் இணைக்கப்பட்டவர்கள்',
          form.groomName && form.brideName ? `${form.groomName} & ${form.brideName}` : '',
          form.weddingDateTime ? `Date: ${form.weddingDateTime.slice(0, 10).split('-').reverse().join('-')}` : '',
          form.weddingDateTime ? `Time: ${formatTime12h(form.weddingDateTime)}` : '',
          form.location ? `Church/Location: ${form.location}` : '',
          form.reception ? `Reception: ${form.reception}` : '',
          form.photoUrl ? `Photo: ${form.photoUrl}` : '',
          form.content,
        ].filter(Boolean).join('\n');
      } else if (form.category === 'DEATH') {
        computedContent = [
          'கர்த்தருக்குள் நித்திரையடைந்தவர்கள்',
          form.memberName ? `Name: ${form.memberName}${form.age ? ` (Age ${form.age})` : ''}` : '',
          form.passingDate ? `Date of Passing: ${form.passingDate}` : '',
          form.funeralDateTime ? `Funeral: ${form.funeralDateTime.slice(0, 10)} ${formatTime12h(form.funeralDateTime)}` : '',
          form.funeralLocation ? `Location: ${form.funeralLocation}` : '',
          form.photoUrl ? `Photo: ${form.photoUrl}` : '',
          form.condolence || form.content,
        ].filter(Boolean).join('\n');
      }
      const res = await fetch(`${API_URL}/api/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({
          title: form.title,
          content: computedContent,
          category: form.category,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to create announcement');
      let notifiedCount = 0;
      const createdId = data?.id || data?.announcement?.id;
      if (createdId) {
        const pubRes = await fetch(`${API_URL}/api/announcements/${createdId}/publish`, {
          method: 'POST',
          headers: getHeaders(),
        });
        if (pubRes.ok) {
          const pubData = await pubRes.json();
          notifiedCount = pubData?.notified ?? 0;
        }
      }
      setMessage(`Published announcement: ${form.title} (${notifiedCount} member(s) notified).`);
      setTimeout(() => setMessage(''), 5000);
      setCompressedInfo('');
      setForm({
        title: '',
        content: '',
        category: 'GENERAL',
        generalSubType: 'Service Changes',
        photoUrl: '',
        groomName: '',
        brideName: '',
        weddingDateTime: '',
        location: '',
        reception: '',
        memberName: '',
        age: '',
        passingDate: '',
        funeralDateTime: '',
        funeralLocation: '',
        condolence: '',
      });
      loadAnnouncements();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handlePublish = async (id: number) => {
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/announcements/${id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to publish announcement');
      setMessage(`Published announcement (${data.notified ?? 0} member(s) notified).`);
      loadAnnouncements();
    } catch (e: any) {
      setError(e.message || 'Failed to publish announcement');
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`${API_URL}/api/announcements/${editing.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setMessage(`Updated announcement: ${editForm.title}`);
      setEditing(null);
      loadAnnouncements();
    }
  };

  const handleDelete = async (a: Announcement) => {
    const res = await fetch(`${API_URL}/api/announcements/${a.id}`, { method: 'DELETE', headers: getHeaders() });
    if (res.ok) {
      setMessage(`Deleted announcement: ${a.title}`);
      loadAnnouncements();
    }
  };

  const filtered = items.filter((a) => (categoryFilter === 'ALL' || a.category === categoryFilter) && (!search.trim() || a.title.toLowerCase().includes(search.trim().toLowerCase())));

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black">
      <header>
        <h1 className="text-2xl font-bold text-black">Announcements Management (அறிவிப்புகள்)</h1>
        <p className="text-sm text-black">Total announcements: {filtered.length}</p>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded text-sm font-medium">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded text-sm font-medium">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <form onSubmit={handleCreate} className="bg-white p-5 rounded-xl border border-slate-300 space-y-4 text-black">
        <h2 className="font-bold text-base text-black">Create Announcement</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-black mb-1">Announcement Type *</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value, photoUrl: '' })}
              className="w-full border border-slate-300 rounded px-3 py-2 text-sm text-black bg-white"
            >
              <option value="GENERAL">General Notice (பொது அறிவிப்பு)</option>
              <option value="MARRIAGE">Marriage Announcement (திருமண அறிவிப்பு)</option>
              <option value="DEATH">Death Announcement (மரண அறிவிப்பு)</option>
              <option value="SPECIAL">Special Program (சிறப்பு நிகழ்ச்சி)</option>
              <option value="OTHER">Other (மற்றவை)</option>
            </select>
          </div>

          {form.category === 'GENERAL' && (
            <div>
              <label className="block text-xs font-semibold text-black mb-1">Notice Sub-Type</label>
              <select
                value={form.generalSubType}
                onChange={(e) => setForm({ ...form, generalSubType: e.target.value })}
                className="w-full border border-slate-300 rounded px-3 py-2 text-sm text-black bg-white"
              >
                <option value="Service Changes">Service Changes</option>
                <option value="Meetings">Meetings</option>
                <option value="Special Programs">Special Programs</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-black mb-1">Title *</label>
            <input
              required
              placeholder="Announcement Title *"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600"
            />
          </div>
        </div>

        {form.category === 'MARRIAGE' && (
          <div className="p-4 rounded-lg bg-amber-50/60 border border-amber-200 space-y-3">
            <div className="text-sm font-bold text-black">கர்த்தரால் திருமணத்தில் இணைக்கப்பட்டவர்கள்</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                placeholder="Groom Name"
                value={form.groomName}
                onChange={(e) => setForm({ ...form, groomName: e.target.value })}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
              />
              <input
                placeholder="Bride Name"
                value={form.brideName}
                onChange={(e) => setForm({ ...form, brideName: e.target.value })}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={(form.weddingDateTime || '').split('T')[0] || ''}
                  onChange={(e) => {
                    const t = (form.weddingDateTime || '').split('T')[1] || '';
                    setForm({ ...form, weddingDateTime: t ? `${e.target.value}T${t}` : e.target.value });
                  }}
                  className="border border-slate-300 rounded px-3 py-2 text-sm text-black bg-white"
                />
                <input
                  type="time"
                  value={(form.weddingDateTime || '').split('T')[1] || ''}
                  onChange={(e) => {
                    const d = (form.weddingDateTime || '').split('T')[0] || new Date().toISOString().slice(0, 10);
                    setForm({ ...form, weddingDateTime: `${d}T${e.target.value}` });
                  }}
                  className="border border-slate-300 rounded px-3 py-2 text-sm text-black bg-white"
                />
              </div>
              <input
                placeholder="Church / Location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
              />
              <input
                placeholder="Reception Details"
                value={form.reception}
                onChange={(e) => setForm({ ...form, reception: e.target.value })}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white md:col-span-2"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-black">Couple Photo (Auto-compressed before upload)</label>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-400 bg-white hover:bg-slate-100 text-xs font-semibold text-black cursor-pointer">
                <span>📷 {form.photoUrl ? 'Change Couple Photo ✓' : 'Upload Couple Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
              {uploadingPhoto && <p className="text-xs text-black font-medium">Compressing & uploading photo...</p>}
              {compressedInfo && <p className="text-xs text-emerald-800 font-semibold">{compressedInfo}</p>}
              {form.photoUrl && (
                <img src={form.photoUrl.startsWith('http') || form.photoUrl.startsWith('data:') ? form.photoUrl : `${API_URL}${form.photoUrl}`} alt="Couple preview" className="h-24 w-24 object-cover rounded border border-slate-300 mt-1" />
              )}
            </div>
          </div>
        )}

        {form.category === 'DEATH' && (
          <div className="p-4 rounded-lg bg-slate-100 border border-slate-300 space-y-3">
            <div className="text-sm font-bold text-black">கர்த்தருக்குள் நித்திரையடைந்தவர்கள்</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                placeholder="Deceased Person Name"
                value={form.memberName}
                onChange={(e) => setForm({ ...form, memberName: e.target.value })}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
              />
              <input
                placeholder="Age"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
              />
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Birth / Passing Date (பிறப்பு / இறப்பு தேதி)</label>
                <input
                  type="date"
                  value={form.passingDate}
                  onChange={(e) => setForm({ ...form, passingDate: e.target.value })}
                  className="w-full border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
                />
              </div>
              <input
                type="datetime-local"
                min={new Date().toISOString().slice(0, 16)}
                value={form.funeralDateTime}
                onChange={(e) => setForm({ ...form, funeralDateTime: e.target.value })}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white"
              />
              <input
                placeholder="Funeral Location"
                value={form.funeralLocation}
                onChange={(e) => setForm({ ...form, funeralLocation: e.target.value })}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white md:col-span-2"
              />
              <textarea
                placeholder="Condolence Message"
                value={form.condolence}
                onChange={(e) => setForm({ ...form, condolence: e.target.value })}
                rows={2}
                className="border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600 bg-white md:col-span-2"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-black">Person Photo (Auto-compressed before upload)</label>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-400 bg-white hover:bg-slate-100 text-xs font-semibold text-black cursor-pointer">
                <span>📷 {form.photoUrl ? 'Change Person Photo ✓' : 'Upload Person Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
              {uploadingPhoto && <p className="text-xs text-black font-medium">Compressing & uploading photo...</p>}
              {compressedInfo && <p className="text-xs text-emerald-800 font-semibold">{compressedInfo}</p>}
              {form.photoUrl && (
                <img src={form.photoUrl.startsWith('http') || form.photoUrl.startsWith('data:') ? form.photoUrl : `${API_URL}${form.photoUrl}`} alt="Person preview" className="h-24 w-24 object-cover rounded border border-slate-300 mt-1" />
              )}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-black mb-1">
            {form.category === 'GENERAL' || form.category === 'SPECIAL' || form.category === 'OTHER' ? 'Details / Content *' : 'Additional Notes (Optional)'}
          </label>
          <textarea
            required={form.category === 'GENERAL' || form.category === 'SPECIAL' || form.category === 'OTHER'}
            placeholder="Enter announcement details..."
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            rows={3}
            className="w-full border border-slate-300 rounded px-3 py-2 text-sm text-black placeholder:text-slate-600"
          />
        </div>

        <button
          type="submit"
          disabled={uploadingPhoto}
          className="px-4 py-2 bg-[#0B1F3A] text-white rounded text-sm font-semibold disabled:opacity-60"
        >
          Publish &amp; Notify Members
        </button>
      </form>

      <div className="space-y-4">
      <div className="bg-white p-3 rounded-xl border border-slate-300 flex flex-wrap gap-2 items-center">
        <h2 className="font-bold text-base text-black w-full">Published Announcements ({items.length})</h2>
        <input
          placeholder="Search announcements..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-slate-300 rounded px-3 py-2 text-sm flex-1 min-w-[200px] text-black placeholder:text-slate-600"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as any)}
          className="border border-slate-300 rounded px-3 py-2 text-sm text-black bg-white"
        >
          <option value="ALL">All Categories ({items.length})</option>
          <option value="GENERAL">General Notice ({items.filter((i) => i.category === 'GENERAL').length})</option>
          <option value="MARRIAGE">Marriage ({items.filter((i) => i.category === 'MARRIAGE').length})</option>
          <option value="DEATH">Death ({items.filter((i) => i.category === 'DEATH').length})</option>
          <option value="SPECIAL">Special ({items.filter((i) => i.category === 'SPECIAL').length})</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-300 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-black">Loading announcements...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-black">No announcements found.</div>
        ) : (
          <table className="w-full text-sm text-black">
            <thead className="bg-slate-100 text-black">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Title</th>
                <th className="text-left px-4 py-2.5 font-semibold">Type</th>
                <th className="text-left px-4 py-2.5 font-semibold">Content & Photo</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-right px-4 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => {
                const photo = extractPhotoUrl(a.content);
                return (
                  <tr key={a.id} className="border-t border-slate-200 align-top">
                    <td className="px-4 py-2.5 font-semibold text-black">{a.title}</td>
                    <td className="px-4 py-2.5 text-black">{a.category || 'GENERAL'}</td>
                    <td className="px-4 py-2.5 text-black whitespace-pre-line">
                      {photo && (
                        <img src={photo} alt={a.title} className="h-16 w-16 object-cover rounded border border-slate-300 mb-2" />
                      )}
                      {a.content}
                    </td>
                    <td className="px-4 py-2.5 text-black">{a.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => handlePublish(a.id)}
                        className="px-2.5 py-1 text-xs bg-emerald-700 text-white rounded font-medium"
                      >
                        Publish & Notify
                      </button>
                      <button
                        onClick={() => setViewing(a)}
                        className="px-2.5 py-1 text-xs border border-slate-400 rounded text-black font-medium"
                      >
                        View
                      </button>
                      <button
                        onClick={() => { setEditing(a); setEditForm({ title: a.title, content: a.content, isActive: a.isActive }); }}
                        className="px-2.5 py-1 text-xs border border-slate-400 rounded text-black font-medium"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(a)}
                        className="px-2.5 py-1 text-xs border border-rose-300 rounded text-rose-700 font-medium"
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
      </div>
      </div>

      {viewing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setViewing(null)}>
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3 text-black" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start gap-2">
              <h3 className="font-bold text-lg">{viewing.title}</h3>
              <button type="button" onClick={() => setViewing(null)} className="px-2.5 py-1 border rounded text-xs">Close</button>
            </div>
            <div className="text-xs text-slate-600">
              Category: <strong>{viewing.category || 'GENERAL'}</strong> • Status: <strong>{viewing.isActive ? 'Published' : 'Inactive'}</strong>
              {viewing.publishedAt ? ` • Published: ${String(viewing.publishedAt).slice(0, 10)}` : ''}
            </div>
            <div className="text-sm whitespace-pre-line border-t pt-3">{viewing.content}</div>
          </div>
        </div>
      )}

      {editing && (
        <form onSubmit={handleEditSave} className="bg-white p-4 rounded-xl border border-indigo-300 space-y-3 text-black">
          <div className="font-semibold text-sm text-black">Edit Announcement</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input
              required
              value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              className="border border-slate-300 rounded px-3 py-1.5 text-sm text-black"
            />
            <textarea
              required
              value={editForm.content}
              onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
              rows={2}
              className="border border-slate-300 rounded px-3 py-1.5 text-sm text-black"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded text-xs font-medium">Save</button>
            <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 border border-slate-400 rounded text-xs text-black">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
