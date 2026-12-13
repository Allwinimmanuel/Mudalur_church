'use client';

import React, { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';

import { API_ORIGIN } from '@/lib/apiConfig';

const API_URL = API_ORIGIN;

interface Member {
  id: number;
  fullName: string;
  phone?: string | null;
  email?: string | null;
  gender?: string | null;
  dob?: string | null;
  address?: string | null;
  membershipNo?: string | null;
  status: string;
  appConnected?: boolean;
  appStatus?: 'CONNECTED' | 'PENDING_APPROVAL' | 'REJECTED' | 'NOT_CONNECTED';
  user?: { lastLoginAt?: string | null } | null;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminMembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [invitations, setInvitations] = useState<Array<{ id: number; code: string; invitedName?: string | null; invitedEmail?: string | null; status: string; expiresAt: string }>>([]);
  const [inviteMsg, setInviteMsg] = useState('');
  const [inviteTab, setInviteTab] = useState<'EXISTING' | 'MANUAL' | 'IMPORT'>('EXISTING');
  const [manualForm, setManualForm] = useState({ fullName: '', phone: '', email: '', gender: '', address: '' });
  const [manualResult, setManualResult] = useState<{ code: string; invitedName: string } | null>(null);
  const [csvRows, setCsvRows] = useState<Array<{ rowNum: number; fullName: string; phone: string; email: string; gender: string; address: string; valid: boolean; error: string; selected: boolean }>>([]);
  const [importedList, setImportedList] = useState<Array<{ id: number; fullName: string; phone: string | null; email: string | null }>>([]);
  const [importedSelected, setImportedSelected] = useState<number[]>([]);

  const handleManualAddInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteMsg('');
    setManualResult(null);
    const res = await fetch(`${API_URL}/api/invitations/manual-add-invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify(manualForm),
    });
    const d = await res.json();
    if (res.ok) {
      setManualResult({ code: d.invitation.code, invitedName: d.member.fullName });
      setManualForm({ fullName: '', phone: '', email: '', gender: '', address: '' });
      setInviteMsg(
        d.emailSent
          ? (d.reused ? 'Existing member reused and invitation email sent.' : 'Member created and invitation email sent.')
          : `Invitation created, but email failed: ${d.emailError || 'Unknown email error'}`
      );
      loadInvitations();
    } else {
      setInviteMsg(d.error || 'Failed to add and invite member.');
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const buf = new Uint8Array(reader.result as ArrayBuffer);
        const wb = XLSX.read(buf, { type: 'array', raw: false });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows2d = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: '' });
        const nonEmpty = rows2d.filter((r) => r.some((c) => String(c || '').trim() !== ''));
        if (nonEmpty.length < 2) {
          setInviteMsg('File must have a header row and at least one data row.');
          return;
        }
        const headers = nonEmpty[0].map((h) => String(h || '').trim().toLowerCase());
        const nameIdx = headers.findIndex((h) => h.includes('name') && !h.includes('family'));
        const phoneIdx = headers.findIndex((h) => h.includes('phone') || h.includes('mobile'));
        const emailIdx = headers.findIndex((h) => h.includes('email') || h.includes('gmail'));
        const genderIdx = headers.findIndex((h) => h.includes('gender'));
        const addrIdx = headers.findIndex((h) => h.includes('address'));
        const seenPhones = new Set<string>();
        const existingPhones = new Set(members.map((m) => String(m.phone || '').trim()).filter(Boolean));

        const parsed = nonEmpty.slice(1).map((cols, i) => {
          const fullName = nameIdx >= 0 ? String(cols[nameIdx] || '').trim() : '';
          const phone = phoneIdx >= 0 ? String(cols[phoneIdx] || '').trim() : '';
          const email = emailIdx >= 0 ? String(cols[emailIdx] || '').trim() : '';
          const gender = genderIdx >= 0 ? String(cols[genderIdx] || '').trim() : '';
          const address = addrIdx >= 0 ? String(cols[addrIdx] || '').trim() : '';
          let error = '';
          if (!fullName) error = 'Missing Full Name';
          else if (!phone || phone.length < 7) error = 'Invalid Phone Number';
          else if (!email || !email.includes('@')) error = 'Invalid Email Address';
          else if (seenPhones.has(phone)) error = 'Duplicate Phone in File';
          else if (existingPhones.has(phone)) error = 'Already in Church';
          if (phone) seenPhones.add(phone);
          return { rowNum: i + 2, fullName, phone, email, gender, address, valid: !error, error, selected: !error };
        });
        setCsvRows(parsed);
        setImportedList([]);
        setInviteMsg('');
      } catch {
        setInviteMsg('Failed to parse spreadsheet. Please upload a valid .xlsx or .csv file.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleConfirmImport = async () => {
    const validRows = csvRows.filter((r) => r.valid && r.selected);
    if (validRows.length === 0) return;
    const res = await fetch(`${API_URL}/api/invitations/import-members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ rows: validRows }),
    });
    const d = await res.json();
    if (res.ok) {
      setImportedList(d.importedMembers || []);
      setImportedSelected((d.importedMembers || []).map((m: { id: number }) => m.id));
      setInviteMsg(`Imported ${(d.importedMembers || []).length} member(s), skipped ${(d.skippedDuplicates || []).length} duplicate(s).`);
    } else {
      setInviteMsg(d.error || 'Import failed.');
    }
  };

  const handleInviteImported = async () => {
    if (importedSelected.length === 0) return;
    const res = await fetch(`${API_URL}/api/invitations/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ memberIds: importedSelected, expiresInDays: 7, sendEmail: true }),
    });
    const d = await res.json();
    if (res.ok) {
      setInviteMsg(`Generated ${(d.invitations || []).length} invitation(s) for imported members.`);
      loadInvitations();
    }
  };

  const loadInvitations = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/invitations`, { headers: getHeaders() });
      if (res.ok) {
        const d = await res.json();
        setInvitations(d.invitations || []);
      }
    } catch {}
  }, []);

  useEffect(() => { loadInvitations(); }, [loadInvitations]);

  const handleInviteSelected = async () => {
    if (selectedIds.length === 0) return;
    setInviteMsg('');
    const res = await fetch(`${API_URL}/api/invitations/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ memberIds: selectedIds, expiresInDays: 7, sendEmail: true }),
    });
    const d = await res.json();
    if (res.ok) {
      setInviteMsg(d.message || `Created ${(d.invitations || []).length} invitation link(s).`);
      setSelectedIds([]);
      loadInvitations();
    } else {
      setInviteMsg(d.error || 'Failed to create invitations.');
    }
  };

  const handleShareWhatsApp = async (inv: { id: number; code: string; invitedName?: string | null }) => {
    const link = `${window.location.origin}/join?code=${inv.code}`;
    const text = `Hello ${inv.invitedName || ''}, you are invited to join our Church Connect portal: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    await fetch(`${API_URL}/api/invitations/${inv.id}/share`, { method: 'PATCH', headers: getHeaders() });
    loadInvitations();
  };

  const [revokingId, setRevokingId] = useState<number | null>(null);

  const handleRevokeInvitation = async (id: number) => {
    if (revokingId === id) return;
    setRevokingId(id);
    try {
      const res = await fetch(`${API_URL}/api/invitations/${id}/revoke`, { method: 'PATCH', headers: getHeaders() });
      if (res.ok) {
        setInvitations((prev) => prev.map((inv) => (inv.id === id ? { ...inv, status: 'REVOKED' } : inv)));
      }
    } finally {
      setRevokingId(null);
    }
  };
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!inviteMsg) return;
    const t = setTimeout(() => setInviteMsg(''), 5000);
    return () => clearTimeout(t);
  }, [inviteMsg]);

  useEffect(() => {
    if (!manualResult) return;
    const t = setTimeout(() => setManualResult(null), 5000);
    return () => clearTimeout(t);
  }, [manualResult]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');

  const [form, setForm] = useState({ fullName: '', phone: '', email: '', gender: 'MALE', dob: '', address: '', membershipNo: '' });
  const [viewing, setViewing] = useState<Member | null>(null);
  const [editing, setEditing] = useState<Member | null>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [editForm, setEditForm] = useState({ fullName: '', phone: '', email: '', gender: 'MALE', address: '', status: 'ACTIVE' });

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (genderFilter) params.set('gender', genderFilter);
      const res = await fetch(`${API_URL}/api/members?${params.toString()}`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load members');
      const list = Array.isArray(data) ? data : data.members || data.items || [];
      setMembers(list);
      setTotal(data.total ?? list.length);
    } catch (e: any) {
      setError(e.message || 'Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, genderFilter]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to create member');
      setMessage(`Created member: ${form.fullName}`);
      setForm({ fullName: '', phone: '', email: '', gender: 'MALE', dob: '', address: '', membershipNo: '' });
      loadMembers();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/members/${editing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to update member');
      setMessage(`Updated member: ${editForm.fullName}`);
      setEditing(null);
      loadMembers();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleArchive = async (m: Member) => {
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/members/${m.id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || data.message || 'Failed to archive member');
      }
      setMessage(`Archived member: ${m.fullName}`);
      loadMembers();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const m = deleteTarget;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/members/${m.id}?permanent=true`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to delete member');
      }
      setDeleteTarget(null);
      setMessage(`Deleted member: ${m.fullName}`);
      loadMembers();
      loadInvitations();
    } catch (e: any) {
      setError(e.message);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-slate-900">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Members Management</h1>
          <p className="text-sm text-slate-600">Total records: {total}</p>
        </div>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}



      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setInviteTab('EXISTING')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${inviteTab === 'EXISTING' ? 'bg-[#0B1F3A] text-white' : 'bg-white border text-slate-700'}`}
        >
          Invite Existing Members
        </button>
        <button
          type="button"
          onClick={() => setInviteTab('MANUAL')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${inviteTab === 'MANUAL' ? 'bg-[#0B1F3A] text-white' : 'bg-white border text-slate-700'}`}
        >
          Manual Add &amp; Invite
        </button>
        <button
          type="button"
          onClick={() => setInviteTab('IMPORT')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${inviteTab === 'IMPORT' ? 'bg-[#0B1F3A] text-white' : 'bg-white border text-slate-700'}`}
        >
          Import Excel / CSV
        </button>
      </div>

      {inviteTab === 'MANUAL' && (
        <form onSubmit={handleManualAddInvite} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3" data-testid="manual-add-invite-form">
          <div className="font-semibold text-sm text-slate-900">Manual Add &amp; Invite</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input required placeholder="Full Name *" value={manualForm.fullName} onChange={(e) => setManualForm({ ...manualForm, fullName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
            <input required placeholder="Phone Number *" value={manualForm.phone} onChange={(e) => setManualForm({ ...manualForm, phone: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
            <input required type="email" placeholder="Gmail / Email Address *" value={manualForm.email} onChange={(e) => setManualForm({ ...manualForm, email: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
            <select value={manualForm.gender} onChange={(e) => setManualForm({ ...manualForm, gender: e.target.value })} className="border rounded px-3 py-1.5 text-sm">
              <option value="">Gender (optional)</option>
              <option value="MALE">MALE</option>
              <option value="FEMALE">FEMALE</option>
            </select>
            <input placeholder="Address (optional)" value={manualForm.address} onChange={(e) => setManualForm({ ...manualForm, address: e.target.value })} className="border rounded px-3 py-1.5 text-sm md:col-span-2" />
          </div>
          <button type="submit" className="px-4 py-1.5 bg-emerald-600 text-white rounded text-sm font-medium">Add Member &amp; Generate Invite</button>
          {manualResult && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs space-y-1">
              <div className="font-semibold text-emerald-900">Invitation created for {manualResult.invitedName}: <span className="font-mono">{manualResult.code}</span></div>
            </div>
          )}
        </form>
      )}

      {inviteTab === 'IMPORT' && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3" data-testid="csv-import-panel">
          <div className="font-semibold text-sm text-slate-900">Import Members from Excel / CSV</div>
          <p className="text-xs text-slate-500">Supports .xlsx, .xls, and .csv. Required columns: Full Name, Phone Number, Email Address. Optional: Gender, Address.</p>
          <input type="file" accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onChange={handleCsvUpload} className="text-xs" />
          {csvRows.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs text-slate-700">
                Total: <strong>{csvRows.length}</strong> | Valid: <strong className="text-emerald-700">{csvRows.filter((r) => r.valid).length}</strong> | Invalid/Duplicate: <strong className="text-rose-700">{csvRows.filter((r) => !r.valid).length}</strong>
              </div>
              <div className="overflow-x-auto max-h-60 border rounded">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-2 py-1.5 text-left">Row</th>
                      <th className="px-2 py-1.5 text-left">Full Name</th>
                      <th className="px-2 py-1.5 text-left">Phone</th>
                      <th className="px-2 py-1.5 text-left">Email</th>
                      <th className="px-2 py-1.5 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvRows.map((r) => (
                      <tr key={r.rowNum} className="border-t">
                        <td className="px-2 py-1.5">{r.rowNum}</td>
                        <td className="px-2 py-1.5">{r.fullName}</td>
                        <td className="px-2 py-1.5">{r.phone}</td>
                        <td className="px-2 py-1.5">{r.email}</td>
                        <td className="px-2 py-1.5">{r.valid ? <span className="text-emerald-700 font-semibold">VALID</span> : <span className="text-rose-600">{r.error}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" onClick={handleConfirmImport} className="px-3 py-1.5 bg-[#0B1F3A] text-white rounded text-xs font-medium">Confirm Import ({csvRows.filter((r) => r.valid && r.selected).length})</button>
            </div>
          )}
          {importedList.length > 0 && (
            <div className="p-3 bg-slate-50 border rounded space-y-2">
              <div className="text-xs font-semibold text-slate-900">Imported Members ({importedList.length})</div>
              <button type="button" onClick={handleInviteImported} className="px-3 py-1.5 bg-emerald-600 text-white rounded text-xs font-medium">Invite Selected Imported ({importedSelected.length})</button>
            </div>
          )}
        </div>
      )}

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2 items-center">
        <input placeholder="Search name, phone, or membership no..." value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} className="border rounded px-3 py-1.5 text-sm flex-1 min-w-[200px]" />
        <select value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }} className="border rounded px-3 py-1.5 text-sm">
          <option value="">All Status</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
        </select>
        <select value={genderFilter} onChange={(e) => { setPage(1); setGenderFilter(e.target.value); }} className="border rounded px-3 py-1.5 text-sm">
          <option value="">All Gender</option>
          <option value="MALE">MALE</option>
          <option value="FEMALE">FEMALE</option>
        </select>
        <button type="button" onClick={() => { setSearch(''); setStatusFilter(''); setGenderFilter(''); setPage(1); }} className="px-3 py-1.5 border rounded text-sm">Clear</button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={handleInviteSelected}
          className="px-3 py-1.5 bg-emerald-600 text-white rounded text-sm font-medium disabled:opacity-40"
          data-testid="invite-selected-btn"
        >
          Invite Selected ({selectedIds.length})
        </button>
      </div>
      {inviteMsg && <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-xs">{inviteMsg}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading members...</div>
        ) : members.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No members found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="px-3 py-2.5 w-8">
                  <input
                    type="checkbox"
                    checked={members.length > 0 && selectedIds.length === members.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? members.map((m) => m.id) : [])}
                  />
                </th>
                <th className="text-left px-4 py-2.5">Name</th>
                <th className="text-left px-4 py-2.5">Membership No</th>
                <th className="text-left px-4 py-2.5">Phone</th>
                <th className="text-left px-4 py-2.5">Gender</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-left px-4 py-2.5">App Status</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(m.id)}
                      onChange={(e) => setSelectedIds(e.target.checked ? [...selectedIds, m.id] : selectedIds.filter((id) => id !== m.id))}
                    />
                  </td>
                  <td className="px-4 py-2.5 font-medium">{m.fullName}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{m.membershipNo || '—'}</td>
                  <td className="px-4 py-2.5">{m.phone || '—'}</td>
                  <td className="px-4 py-2.5">{m.gender || '—'}</td>
                  <td className="px-4 py-2.5"><span className="px-2 py-0.5 rounded-full text-xs bg-slate-100">{m.status}</span></td>
                  <td className="px-4 py-2.5">
                    {m.appStatus === 'CONNECTED' || (!m.appStatus && m.appConnected) ? (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-800 font-medium">Connected</span>
                    ) : m.appStatus === 'PENDING_APPROVAL' ? (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-800 font-medium">Pending Approval</span>
                    ) : m.appStatus === 'REJECTED' ? (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-rose-100 text-rose-700 font-medium">Rejected</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-500">Not Connected</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-2 relative">
                    <button onClick={() => setViewing(m)} className="px-2 py-1 text-xs border rounded">View</button>
                    <button onClick={() => { setEditing(m); setEditForm({ fullName: m.fullName, phone: m.phone || '', email: m.email || '', gender: m.gender || 'MALE', address: m.address || '', status: m.status }); }} className="px-2 py-1 text-xs border rounded">Edit</button>
                    <button onClick={() => handleArchive(m)} className="px-2 py-1 text-xs border rounded text-rose-600">Archive</button>
                    <div className="inline-block relative">
                      <button
                        type="button"
                        aria-label={`More actions for ${m.fullName}`}
                        onClick={() => setOpenMenuId(openMenuId === m.id ? null : m.id)}
                        className="px-2 py-1 text-xs border rounded text-slate-700 hover:bg-slate-50"
                      >
                        ⋮
                      </button>
                      {openMenuId === m.id && (
                        <div className="absolute right-full mr-2 top-0 w-36 bg-white border border-slate-200 rounded-lg shadow-lg z-30 text-left">
                          <button
                            type="button"
                            onClick={() => { setOpenMenuId(null); setDeleteTarget(m); }}
                            className="w-full text-left px-3 py-2 text-xs text-rose-700 hover:bg-rose-50 font-medium rounded-lg"
                          >
                            Delete Member
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setDeleteTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full space-y-3 text-sm text-slate-900">
            <strong className="text-rose-700 text-base block">Delete Member Permanently</strong>
            <p className="text-slate-700">
              Are you sure you want to permanently delete <strong>{deleteTarget.fullName}</strong> ({deleteTarget.email || deleteTarget.phone || 'No email/phone'}) from this church?
            </p>
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
              This action is permanent. Pending invitations for this member in this church will be revoked. Their global account and memberships in other churches will not be affected.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 text-xs border rounded-lg">
                Cancel
              </button>
              <button type="button" onClick={confirmDelete} className="px-3 py-1.5 text-xs bg-rose-600 text-white rounded-lg font-medium">
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setViewing(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full space-y-2 text-sm text-slate-900">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <strong className="text-[#0B1F3A] text-base">Member Details</strong>
              <button onClick={() => setViewing(null)} className="text-xs text-slate-500 hover:text-slate-800">Close</button>
            </div>
            <div><strong>Name:</strong> {viewing.fullName}</div>
            <div><strong>Phone:</strong> {viewing.phone || '—'}</div>
            <div><strong>Email:</strong> {viewing.email || '—'}</div>
            <div><strong>Membership No:</strong> {viewing.membershipNo || '—'}</div>
            <div><strong>Status:</strong> {viewing.status}</div>
            <div><strong>Address:</strong> {viewing.address || '—'}</div>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setEditing(null)}>
          <form onSubmit={handleEditSave} onClick={(e) => e.stopPropagation()} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full space-y-4 text-slate-900">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <div className="font-bold text-base">Edit Member: {editing.fullName}</div>
              <button type="button" onClick={() => setEditing(null)} className="text-xs text-slate-500 hover:text-slate-800">Close</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
              <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
              <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="border rounded px-3 py-1.5 text-sm">
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 border rounded text-xs">Cancel</button>
              <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded text-xs font-medium">Save</button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3" data-testid="invitations-section">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm text-slate-900">Member Invitations ({invitations.length})</h2>
          <span className="text-[11px] text-slate-500">Invitation links require Admin approval after acceptance</span>
        </div>
        {invitations.length === 0 ? (
          <div className="text-xs text-slate-500">No invitations created yet. Select members above and click Invite Selected.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="text-left px-3 py-2">Member</th>
                  <th className="text-left px-3 py-2">Code</th>
                  <th className="text-left px-3 py-2">Status</th>
                  <th className="text-right px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((inv) => {
                  const isExpired = new Date(inv.expiresAt) < new Date() && (inv.status === 'PENDING' || inv.status === 'SENT');
                  const displayStatus = isExpired
                    ? 'EXPIRED'
                    : inv.status === 'PENDING'
                    ? 'CREATED'
                    : inv.status === 'SENT'
                    ? 'SHARED'
                    : inv.status;
                  return (
                    <tr key={inv.id} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-medium text-slate-900">{inv.invitedName || inv.invitedEmail || 'Member'}</td>
                      <td className="px-3 py-2 font-mono text-indigo-700">{inv.code}</td>
                      <td className="px-3 py-2">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">{displayStatus}</span>
                      </td>
                      <td className="px-3 py-2 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => navigator.clipboard.writeText(`${window.location.origin}/join?code=${inv.code}`)}
                          className="px-2 py-1 border rounded text-slate-700 hover:bg-slate-50"
                        >
                          Copy Link
                        </button>
                        {(inv.status === 'PENDING' || inv.status === 'SENT') && !isExpired && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleShareWhatsApp(inv)}
                              className="px-2 py-1 border border-emerald-300 text-emerald-700 rounded hover:bg-emerald-50"
                            >
                              WhatsApp
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevokeInvitation(inv.id)}
                              className="px-2 py-1 border border-rose-300 text-rose-700 rounded hover:bg-rose-50"
                            >
                              Revoke
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
