'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

const CATEGORIES = [
  'Official Letters',
  'Church Circulars',
  'Meeting Minutes',
  'Church Policies',
  'Membership Documents',
  'Certificates',
  'Financial Reports',
  'Other',
];

const VISIBILITIES = [
  { value: 'ADMIN_ONLY', label: 'Admin Only', desc: 'SUPER_ADMIN & CHURCH_ADMIN only' },
  { value: 'PASTOR_AND_ADMIN', label: 'Pastor & Admin', desc: 'SUPER_ADMIN, CHURCH_ADMIN & PASTOR' },
  { value: 'ALL_APPROVED_MEMBERS', label: 'All Approved Members', desc: 'Admins, Pastors & approved church members' },
];

interface ChurchDocument {
  id: number;
  title: string;
  description?: string | null;
  category: string;
  visibility: string;
  expiryDate?: string | null;
  reviewDate?: string | null;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  uploadedBy: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminDocumentsPage() {
  const [docs, setDocs] = useState<ChurchDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [expiring30Count, setExpiring30Count] = useState(0);
  const [expiring7Count, setExpiring7Count] = useState(0);
  const [expiredCount, setExpiredCount] = useState(0);
  const [overdueReviewCount, setOverdueReviewCount] = useState(0);
  const [alerts, setAlerts] = useState<Array<{ documentId: number; title: string; condition: string }>>([]);
  const [historyDoc, setHistoryDoc] = useState<{ title: string; reviews: Array<{ id: number; status: string; notes?: string | null; reviewDate: string }> } | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState('ALL');
  const [editing, setEditing] = useState<ChurchDocument | null>(null);
  const [editForm, setEditForm] = useState({ title: '', description: '', category: 'Other', visibility: 'ADMIN_ONLY', expiryDate: '', reviewDate: '' });
  const [uploadForm, setUploadForm] = useState({ title: '', description: '', category: 'Official Letters', visibility: 'ADMIN_ONLY', expiryDate: '', reviewDate: '' });
  const [file, setFile] = useState<File | null>(null);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'ALL') params.set('category', category);
      if (visibilityFilter !== 'ALL') params.set('visibility', visibilityFilter);
      const res = await fetch(`${API_URL}/api/documents?${params.toString()}`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load documents');
      setDocs(data.documents || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);

      const [expRes, ovRes] = await Promise.all([
        fetch(`${API_URL}/api/documents/expiry`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/documents/overdue`, { headers: getHeaders() }),
      ]);
      const expData = expRes.ok ? await expRes.json() : { expiring7: [], expiring30: [], alerts: [] };
      const ovData = ovRes.ok ? await ovRes.json() : { expired: [], overdueReviews: [], alerts: [] };
      setExpiring7Count((expData.expiring7 || []).length);
      setExpiring30Count((expData.expiring30 || []).length);
      setExpiredCount((ovData.expired || []).length);
      setOverdueReviewCount((ovData.overdueReviews || []).length);
      setAlerts([...(ovData.alerts || []), ...(expData.alerts || [])]);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, category, visibilityFilter]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }
    setError('');
    setMessage('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', uploadForm.title || file.name);
      fd.append('description', uploadForm.description);
      fd.append('category', uploadForm.category);
      fd.append('visibility', uploadForm.visibility);
      if (uploadForm.expiryDate) fd.append('expiryDate', uploadForm.expiryDate);
      if (uploadForm.reviewDate) fd.append('reviewDate', uploadForm.reviewDate);
      const res = await fetch(`${API_URL}/api/documents`, {
        method: 'POST',
        headers: getHeaders(),
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to upload document');
      setMessage(`Uploaded document: ${data.title}`);
      setUploadForm({ title: '', description: '', category: 'Official Letters', visibility: 'ADMIN_ONLY', expiryDate: '', reviewDate: '' });
      setFile(null);
      loadDocs();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDownload = async (doc: ChurchDocument) => {
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/documents/${doc.id}/download`, { headers: getHeaders() });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalFileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const startEdit = (doc: ChurchDocument) => {
    setEditing(doc);
    setEditForm({
      title: doc.title,
      description: doc.description || '',
      category: doc.category,
      visibility: doc.visibility || 'ADMIN_ONLY',
      expiryDate: doc.expiryDate ? doc.expiryDate.slice(0, 10) : '',
      reviewDate: doc.reviewDate ? doc.reviewDate.slice(0, 10) : '',
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/documents/${editing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update document');
      setMessage(`Updated document: ${editForm.title}`);
      setEditing(null);
      loadDocs();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleReview = async (doc: ChurchDocument) => {
    const res = await fetch(`${API_URL}/api/documents/${doc.id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ notes: 'Reviewed via admin dashboard' }),
    });
    if (res.ok) {
      setMessage(`Reviewed document: ${doc.title}`);
      loadDocs();
    }
  };

  const handleViewHistory = async (doc: ChurchDocument) => {
    const res = await fetch(`${API_URL}/api/documents/${doc.id}/review-history`, { headers: getHeaders() });
    if (res.ok) {
      const data = await res.json();
      setHistoryDoc({ title: doc.title, reviews: data.reviews || [] });
    }
  };

  const handleArchive = async (doc: ChurchDocument) => {
    const res = await fetch(`${API_URL}/api/documents/${doc.id}/archive`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ isArchived: true }),
    });
    if (res.ok) {
      setMessage(`Archived document: ${doc.title}`);
      loadDocs();
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Documents</h1>
          <p className="text-sm text-slate-600">Total active documents: {total}</p>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Active Docs</div><div className="text-xl font-bold text-[#0B1F3A]">{total}</div></div>
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Expiring ≤30d</div><div className="text-xl font-bold text-amber-600">{expiring30Count}</div></div>
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Expiring ≤7d</div><div className="text-xl font-bold text-orange-600">{expiring7Count}</div></div>
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Expired</div><div className="text-xl font-bold text-rose-600">{expiredCount}</div></div>
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Overdue Reviews</div><div className="text-xl font-bold text-rose-700">{overdueReviewCount}</div></div>
      </div>

      {alerts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
          <div className="font-semibold">Document Alerts ({alerts.length})</div>
          {alerts.slice(0, 5).map((a) => (
            <div key={`${a.documentId}-${a.condition}`}>• {a.title}: <strong>{a.condition}</strong></div>
          ))}
        </div>
      )}

      {historyDoc && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm space-y-2">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-[#0B1F3A]">Review History: {historyDoc.title}</h3>
            <button onClick={() => setHistoryDoc(null)} className="text-xs underline">Close</button>
          </div>
          {historyDoc.reviews.length === 0 ? (
            <p className="text-xs text-slate-500">No reviews recorded yet.</p>
          ) : (
            historyDoc.reviews.map((r) => (
              <div key={r.id} className="text-xs border-t pt-1">
                <strong>{r.status}</strong> on {new Date(r.reviewDate).toLocaleDateString()} — {r.notes || 'No notes'}
              </div>
            ))
          )}
        </div>
      )}

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 flex flex-wrap gap-4">
        {VISIBILITIES.map((v) => (
          <span key={v.value}><strong>{v.label}:</strong> {v.desc}</span>
        ))}
      </div>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <form onSubmit={handleUpload} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h2 className="font-semibold text-sm text-[#0B1F3A]">Upload Document (Max 10 MB)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input required placeholder="Document Title *" value={uploadForm.title} onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <select aria-label="Upload Category" value={uploadForm.category} onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })} className="border rounded px-3 py-1.5 text-sm">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select aria-label="Upload Visibility" value={uploadForm.visibility} onChange={(e) => setUploadForm({ ...uploadForm, visibility: e.target.value })} className="border rounded px-3 py-1.5 text-sm">
            {VISIBILITIES.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
          </select>
          <input placeholder="Description" value={uploadForm.description} onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input type="date" aria-label="Expiry Date" title="Expiry Date" value={uploadForm.expiryDate} onChange={(e) => setUploadForm({ ...uploadForm, expiryDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input type="date" aria-label="Review Date" title="Review Date" value={uploadForm.reviewDate} onChange={(e) => setUploadForm({ ...uploadForm, reviewDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="border rounded px-2 py-1 text-sm md:col-span-3" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Upload Document</button>
      </form>

      {editing && (
        <form onSubmit={handleUpdate} className="bg-amber-50 p-4 rounded-xl border border-amber-200 space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold text-sm text-[#0B1F3A]">Edit Document: {editing.title}</h2>
            <button type="button" onClick={() => setEditing(null)} className="text-xs underline text-slate-600">Cancel</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input required value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
            <select aria-label="Edit Category" value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select aria-label="Edit Visibility" value={editForm.visibility} onChange={(e) => setEditForm({ ...editForm, visibility: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white">
              {VISIBILITIES.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
            </select>
            <input placeholder="Description" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
            <input type="date" aria-label="Edit Expiry Date" value={editForm.expiryDate} onChange={(e) => setEditForm({ ...editForm, expiryDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
            <input type="date" aria-label="Edit Review Date" value={editForm.reviewDate} onChange={(e) => setEditForm({ ...editForm, reviewDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
          </div>
          <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Save Changes</button>
        </form>
      )}

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2 items-center">
        <input placeholder="Search title or filename..." value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} className="border rounded px-3 py-1.5 text-sm min-w-[200px]" />
        <select aria-label="Filter by category" value={category} onChange={(e) => { setPage(1); setCategory(e.target.value); }} className="border rounded px-2.5 py-1.5 text-sm">
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by visibility" value={visibilityFilter} onChange={(e) => { setPage(1); setVisibilityFilter(e.target.value); }} className="border rounded px-2.5 py-1.5 text-sm">
          <option value="ALL">All Visibilities</option>
          {VISIBILITIES.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
        </select>
        {(search || category !== 'ALL' || visibilityFilter !== 'ALL') && (
          <button onClick={() => { setSearch(''); setCategory('ALL'); setVisibilityFilter('ALL'); setPage(1); }} className="px-2.5 py-1.5 border rounded text-xs text-slate-600">Clear Filters</button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading documents...</div>
        ) : docs.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No documents found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Title</th>
                <th className="text-left px-4 py-2.5">Category</th>
                <th className="text-left px-4 py-2.5">Visibility</th>
                <th className="text-left px-4 py-2.5">File</th>
                <th className="text-left px-4 py-2.5">Size</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{d.title}</td>
                  <td className="px-4 py-2.5">{d.category}</td>
                  <td className="px-4 py-2.5"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{d.visibility}</span></td>
                  <td className="px-4 py-2.5">{d.originalFileName}</td>
                  <td className="px-4 py-2.5">{formatSize(d.fileSize)}</td>
                  <td className="px-4 py-2.5 text-right space-x-1">
                    <button onClick={() => handleDownload(d)} className="px-2 py-1 text-xs border rounded">Download</button>
                    <button onClick={() => handleReview(d)} className="px-2 py-1 text-xs border rounded text-emerald-700">Review</button>
                    <button onClick={() => handleViewHistory(d)} className="px-2 py-1 text-xs border rounded">History</button>
                    <button onClick={() => startEdit(d)} className="px-2 py-1 text-xs border rounded text-[#0B1F3A]">Edit</button>
                    <button onClick={() => handleArchive(d)} className="px-2 py-1 text-xs border rounded text-rose-600">Archive</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-end items-center gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 border rounded disabled:opacity-50">Prev</button>
          <span>Page {page} of {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 border rounded disabled:opacity-50">Next</button>
        </div>
      )}
    </div>
  );
}
