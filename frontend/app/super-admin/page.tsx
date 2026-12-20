'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { TN_DENOMINATIONS, getCountries, getStates, getDistricts, getVillages } from '@/lib/churchMasterData';

import { API_ORIGIN } from '@/lib/apiConfig';

const API_URL = API_ORIGIN;

interface Church {
  id: number;
  churchCode: string;
  name: string;
  denomination?: string | null;
  state: string;
  district: string;
  city: string;
  address?: string | null;
  pastorName?: string | null;
  pastorPhone?: string | null;
  isActive: boolean;
  registrationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  rejectionReason?: string | null;
}

interface ChurchAdmin {
  id: number;
  fullName: string;
  phone: string;
  isActive: boolean;
}

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function getChurchPortalUrl(city?: string | null, churchCode?: string | null): string {
  const slug = (city || churchCode || 'church').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('localhost')) {
    const port = window.location.port ? `:${window.location.port}` : '';
    return `${window.location.protocol}//${slug}.localhost${port}/admin/login`;
  }
  return `/admin/${(churchCode || '').toLowerCase()}`;
}

export default function SuperAdminPage() {
  const [churches, setChurches] = useState<Church[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 10000);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 5000);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 6000);
    return () => clearTimeout(t);
  }, [error]);

  // Search & filters
  const [search, setSearch] = useState('');
  const [regFilter, setRegFilter] = useState('');
  const [opFilter, setOpFilter] = useState('');

  // Create form
  const [country, setCountry] = useState('India');
  const [customDenomination, setCustomDenomination] = useState('');
  const [customState, setCustomState] = useState('');
  const [customDistrict, setCustomDistrict] = useState('');
  const [customCity, setCustomCity] = useState('');
  const [form, setForm] = useState({
    name: '', denomination: '', state: 'Tamil Nadu', district: '', city: '',
    address: '', pastorName: '', pastorPhone: '', registrationStatus: 'APPROVED',
  });
  const [provisionedResult, setProvisionedResult] = useState<{
    churchCode: string;
    churchName: string;
    username: string;
    tempPassword: string;
    adminUrl: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // View Details modal state
  const [viewingChurch, setViewingChurch] = useState<Church | null>(null);
  const [viewingAdmins, setViewingAdmins] = useState<ChurchAdmin[]>([]);
  const [openMore, setOpenMore] = useState<{ church: Church; top: number; left: number } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMore(null);
        setViewingChurch(null);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-more-menu="true"]')) {
        setOpenMore(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const openViewDetails = async (c: Church) => {
    setViewingChurch(c);
    setViewingAdmins([]);
    const res = await fetch(`${API_URL}/api/super-admin/churches/${c.id}/admins`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (res.ok) setViewingAdmins(data.admins || []);
  };

  const handleArchive = async (c: Church) => {
    if (!window.confirm(`Archive ${c.churchCode} (${c.name})? This will safely suspend the church without deleting records.`)) return;
    setOpenMore(null);
    const res = await fetch(`${API_URL}/api/super-admin/churches/${c.id}/archive`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      setMessage(`Archived ${c.churchCode}`);
      loadChurches();
    }
  };

  // Edit state
  const [editing, setEditing] = useState<Church | null>(null);
  const [editForm, setEditForm] = useState({ name: '', state: '', district: '', city: '', address: '', pastorName: '', pastorPhone: '' });

  // Reject state
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Admin assignment state
  const [adminChurch, setAdminChurch] = useState<Church | null>(null);
  const [admins, setAdmins] = useState<ChurchAdmin[]>([]);
  const [assignUserId, setAssignUserId] = useState('');

  const loadChurches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (regFilter) params.set('registrationStatus', regFilter);
      if (opFilter) params.set('operationalStatus', opFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${API_URL}/api/super-admin/churches${qs}`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        throw new Error('Super Admin authentication required. Please sign in at /admin/login.');
      }
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load churches');
      setChurches(data.churches || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load churches');
    } finally {
      setLoading(false);
    }
  }, [search, regFilter, opFilter]);

  useEffect(() => {
    loadChurches();
  }, [loadChurches]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const payload = {
        ...form,
        denomination: form.denomination === '__OTHER__' ? customDenomination.trim() : form.denomination,
        state: form.state === '__OTHER__' ? customState.trim() : form.state,
        district: form.district === '__OTHER__' ? customDistrict.trim() : form.district,
        city: form.city === '__OTHER__' ? customCity.trim() : form.city,
      };
      const res = await fetch(`${API_URL}/api/super-admin/churches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to register church');
      setMessage(`Registered ${data.church.churchCode}: ${data.church.name}`);
      if (data.adminProvisioning) {
        setProvisionedResult({
          churchCode: data.church.churchCode,
          churchName: data.church.name,
          username: data.adminProvisioning.username,
          tempPassword: data.adminProvisioning.tempPassword,
          adminUrl: getChurchPortalUrl(data.church.city, data.church.churchCode),
        });
      }
      setForm({ name: '', denomination: '', state: '', district: '', city: '', address: '', pastorName: '', pastorPhone: '', registrationStatus: 'APPROVED' });
      setCustomDenomination('');
      setCustomState('');
      setCustomDistrict('');
      setCustomCity('');
      loadChurches();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const toggleStatus = async (church: Church) => {
    setMessage('');
    setError('');
    const res = await fetch(`${API_URL}/api/super-admin/churches/${church.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ isActive: !church.isActive }),
    });
    if (res.ok) {
      setMessage(`${church.churchCode} ${!church.isActive ? 'activated' : 'suspended'}`);
      loadChurches();
    }
  };

  const handleApprove = async (church: Church) => {
    const res = await fetch(`${API_URL}/api/super-admin/churches/${church.id}/approve`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      setMessage(`Approved ${church.churchCode}`);
      loadChurches();
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingId || !rejectReason.trim()) return;
    const res = await fetch(`${API_URL}/api/super-admin/churches/${rejectingId}/reject`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ reason: rejectReason.trim() }),
    });
    if (res.ok) {
      setMessage('Church registration rejected');
      setRejectingId(null);
      setRejectReason('');
      loadChurches();
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`${API_URL}/api/super-admin/churches/${editing.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setMessage(`Updated ${editing.churchCode}`);
      setEditing(null);
      loadChurches();
    }
  };

  const openAdmins = async (church: Church) => {
    setAdminChurch(church);
    const res = await fetch(`${API_URL}/api/super-admin/churches/${church.id}/admins`, { headers: getAuthHeaders() });
    const data = await res.json();
    if (res.ok) setAdmins(data.admins || []);
  };

  const handleAssignAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminChurch || !assignUserId) return;
    setError('');
    const res = await fetch(`${API_URL}/api/super-admin/churches/${adminChurch.id}/admins`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ userId: Number(assignUserId) }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.message || 'Failed to assign admin');
      return;
    }
    setAssignUserId('');
    openAdmins(adminChurch);
  };

  const handleRevokeAdmin = async (userId: number) => {
    if (!adminChurch) return;
    const res = await fetch(`${API_URL}/api/super-admin/churches/${adminChurch.id}/admins/${userId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (res.ok) openAdmins(adminChurch);
  };

  const handleResetAdminPassword = async (userId: number) => {
    if (!adminChurch) return;
    setError('');
    const res = await fetch(`${API_URL}/api/super-admin/churches/${adminChurch.id}/admins/${userId}/reset-password`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.message || 'Failed to reset password');
      return;
    }
    setProvisionedResult({
      churchCode: adminChurch.churchCode,
      churchName: adminChurch.name,
      username: data.username,
      tempPassword: data.tempPassword,
      adminUrl: data.adminUrl || `/admin/${adminChurch.churchCode.toLowerCase()}`,
    });
  };

  const total = churches.length;
  const pendingCount = churches.filter((c) => c.registrationStatus === 'PENDING').length;
  const approvedCount = churches.filter((c) => c.registrationStatus === 'APPROVED').length;
  const activeCount = churches.filter((c) => c.isActive).length;
  const suspendedCount = churches.filter((c) => !c.isActive).length;

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <header>
          <h1 className="text-3xl font-bold text-slate-900">Super Admin — Church Directory</h1>
          <p className="text-slate-600 mt-1">Manage church registrations, approvals, status, and Church Admins</p>
        </header>

        {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm">{message}</div>}
        {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-sm">{error}</div>}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Total</div><div className="text-2xl font-bold text-slate-900">{total}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Pending</div><div className="text-2xl font-bold text-amber-600">{pendingCount}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Approved</div><div className="text-2xl font-bold text-blue-600">{approvedCount}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Active</div><div className="text-2xl font-bold text-emerald-600">{activeCount}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Suspended</div><div className="text-2xl font-bold text-rose-600">{suspendedCount}</div></div>
        </div>

        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Register New Church</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input required placeholder="Church Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400-lg px-3 py-2 text-sm" />
            <select
              required
              value={form.denomination}
              onChange={(e) => setForm({ ...form, denomination: e.target.value })}
              className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white"
            >
              <option value="">Select Denomination *</option>
              {TN_DENOMINATIONS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
              <option value="__OTHER__">Other</option>
            </select>
            {form.denomination === '__OTHER__' && (
              <input
                required
                placeholder="Enter Denomination *"
                value={customDenomination}
                onChange={(e) => setCustomDenomination(e.target.value)}
                className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white"
              />
            )}
            <select
              required
              value={country}
              onChange={(e) => {
                const nextCountry = e.target.value;
                setCountry(nextCountry);
                setForm({ ...form, state: '', district: '', city: '' });
              }}
              className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white"
            >
              {getCountries().map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
              <option value="__OTHER__">Other</option>
            </select>
            <select
              required
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value, district: '', city: '' })}
              className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white"
            >
              <option value="">Select State *</option>
              {getStates(country).map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
              <option value="__OTHER__">Other</option>
            </select>
            {form.state === '__OTHER__' && (
              <input
                required
                placeholder="Enter State *"
                value={customState}
                onChange={(e) => setCustomState(e.target.value)}
                className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white"
              />
            )}
            <select
              required
              disabled={!form.state}
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value, city: '' })}
              className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white disabled:bg-slate-100"
            >
              <option value="">Select District *</option>
              {(form.state === '__OTHER__' ? [] : getDistricts(country, form.state)).map((dist) => (
                <option key={dist} value={dist}>{dist}</option>
              ))}
              <option value="__OTHER__">Other</option>
            </select>
            {form.district === '__OTHER__' && (
              <input
                required
                placeholder="Enter District *"
                value={customDistrict}
                onChange={(e) => setCustomDistrict(e.target.value)}
                className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white"
              />
            )}
            <select
              required
              disabled={!form.district}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white disabled:bg-slate-100"
            >
              <option value="">Select Village / Town *</option>
              {(form.district === '__OTHER__' ? [] : getVillages(country, form.state, form.district)).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
              <option value="__OTHER__">Other</option>
            </select>
            {form.city === '__OTHER__' && (
              <input
                required
                placeholder="Enter Village / Town *"
                value={customCity}
                onChange={(e) => setCustomCity(e.target.value)}
                className="border border-slate-300 rounded text-slate-900 px-3 py-2 text-sm bg-white"
              />
            )}
            <input placeholder="Pastor Name" value={form.pastorName} onChange={(e) => setForm({ ...form, pastorName: e.target.value })} className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700">Register Church</button>
        </form>

        {provisionedResult && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3" data-testid="provisioning-success">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-emerald-900">
                  Church Registered &amp; Admin Provisioned ({provisionedResult.churchCode})
                </h3>
                <p className="text-sm text-emerald-800">{provisionedResult.churchName}</p>
              </div>
              <button
                type="button"
                onClick={() => setProvisionedResult(null)}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-900 px-2 py-1 rounded border border-emerald-300"
              >
                Dismiss
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <div className="bg-white rounded-lg border border-emerald-200 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">Admin Username</div>
                  <div className="font-mono font-semibold text-slate-900" data-testid="prov-username">{provisionedResult.username}</div>
                </div>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard.writeText(provisionedResult.username); setCopiedField('username'); }}
                  className="px-2 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded"
                >
                  {copiedField === 'username' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="bg-white rounded-lg border border-emerald-200 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">Temporary Password</div>
                  <div className="font-mono font-semibold text-slate-900" data-testid="prov-password">{provisionedResult.tempPassword}</div>
                </div>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard.writeText(provisionedResult.tempPassword); setCopiedField('password'); }}
                  className="px-2 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded"
                >
                  {copiedField === 'password' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="bg-white rounded-lg border border-emerald-200 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">Admin Portal URL</div>
                  <a
                    href={provisionedResult.adminUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono font-semibold text-indigo-700 hover:underline break-all text-xs"
                    data-testid="prov-url"
                  >
                    {typeof window !== 'undefined' ? `${window.location.origin}${provisionedResult.adminUrl}` : provisionedResult.adminUrl}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${provisionedResult.adminUrl}` : provisionedResult.adminUrl;
                    navigator.clipboard.writeText(fullUrl);
                    setCopiedField('url');
                  }}
                  className="px-2 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded shrink-0"
                >
                  {copiedField === 'url' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Important: The Church Admin must change this temporary password during their first login. This temporary password is shown only once and will not be displayed again.
            </p>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
          <input placeholder="Search by CH ID or name..." value={search} onChange={(e) => setSearch(e.target.value)} className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400-lg px-3 py-2 text-sm flex-1 min-w-[200px]" />
          <select value={regFilter} onChange={(e) => setRegFilter(e.target.value)} className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400-lg px-3 py-2 text-sm">
            <option value="">All Registration</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
          <select value={opFilter} onChange={(e) => setOpFilter(e.target.value)} className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400-lg px-3 py-2 text-sm">
            <option value="">All Operational</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
          <button type="button" onClick={() => { setSearch(''); setRegFilter(''); setOpFilter(''); }} className="px-3 py-2 border border-slate-300 rounded text-slate-900 placeholder:text-slate-400-lg text-sm">Clear Filters</button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading churches...</div>
          ) : churches.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">No churches match the current filters.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="text-left px-4 py-3">Code</th>
                  <th className="text-left px-4 py-3">Church Name</th>
                  <th className="text-left px-4 py-3">Location</th>
                  <th className="text-left px-4 py-3">Registration</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {[...churches].sort((a, b) => b.id - a.id).map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono font-bold text-indigo-700">{c.churchCode}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600">{c.city}, {c.state}</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">{c.registrationStatus}</span></td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${c.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {c.isActive ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5 relative">
                        {c.registrationStatus === 'PENDING' && (
                          <>
                            <button onClick={() => handleApprove(c)} className="px-2 py-1 text-xs rounded bg-emerald-600 text-white">Approve</button>
                            <button onClick={() => setRejectingId(c.id)} className="px-2 py-1 text-xs rounded bg-rose-600 text-white">Reject</button>
                          </>
                        )}
                        <button onClick={() => openViewDetails(c)} className="px-2 py-1 text-xs rounded border border-slate-300 text-slate-700 hover:bg-slate-50">View</button>
                        <button onClick={() => { setEditing(c); setEditForm({ name: c.name, state: c.state, district: c.district, city: c.city, address: c.address || '', pastorName: c.pastorName || '', pastorPhone: c.pastorPhone || '' }); }} className="px-2 py-1 text-xs rounded border border-slate-300 text-slate-700 hover:bg-slate-50">Edit</button>
                        <button onClick={() => openAdmins(c)} className="px-2 py-1 text-xs rounded border border-slate-300 text-slate-700 hover:bg-slate-50">Admins</button>
                        <a
                          href={getChurchPortalUrl(c.city, c.churchCode)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 text-xs rounded border border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                        >
                          Open Portal
                        </a>
                        <div className="relative" data-more-menu="true">
                          <button
                            type="button"
                            onClick={(e) => {
                              if (openMore?.church.id === c.id) {
                                setOpenMore(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const menuHeight = 110;
                                const top = rect.bottom + menuHeight > window.innerHeight ? Math.max(8, rect.top - menuHeight) : rect.bottom + 4;
                                const left = Math.max(8, Math.min(rect.right - 144, window.innerWidth - 152));
                                setOpenMore({ church: c, top, left });
                              }
                            }}
                            className="px-2 py-1 text-xs rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
                            data-testid={`more-btn-${c.churchCode}`}
                          >
                            More ▾
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {rejectingId && (
          <form onSubmit={handleReject} className="bg-white p-4 rounded-xl border border-rose-200 space-y-2">
            <div className="font-semibold text-sm">Reject Church Registration</div>
            <input required placeholder="Rejection reason..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400-lg px-3 py-2 text-sm w-full" />
            <div className="flex gap-2">
              <button type="submit" className="px-3 py-1.5 bg-rose-600 text-white rounded text-xs">Confirm Reject</button>
              <button type="button" onClick={() => setRejectingId(null)} className="px-3 py-1.5 border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 text-xs">Cancel</button>
            </div>
          </form>
        )}

        {editing && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            onClick={() => setEditing(null)}
          >
            <form
              onSubmit={handleEditSave}
              onClick={(e) => e.stopPropagation()}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full space-y-4"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <div className="font-bold text-base text-slate-900">Edit {editing.churchCode}</div>
                <button type="button" onClick={() => setEditing(null)} className="text-xs text-slate-500 hover:text-slate-800">Close</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="Name" className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 px-3 py-2 text-sm" />
                <input required value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} placeholder="City / Village" className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 px-3 py-2 text-sm" />
                <input required value={editForm.state} onChange={(e) => setEditForm({ ...editForm, state: e.target.value })} placeholder="State" className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 text-xs hover:bg-slate-50">Cancel</button>
                <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded text-xs font-medium hover:bg-indigo-700">Save Changes</button>
              </div>
            </form>
          </div>
        )}

        {openMore && (
          <div
            data-more-menu="true"
            data-testid="more-dropdown-menu"
            style={{ position: 'fixed', top: openMore.top, left: openMore.left, zIndex: 60 }}
            className="w-40 bg-white border border-slate-200 rounded-lg shadow-xl py-1 text-left"
          >
            {openMore.church.registrationStatus === 'PENDING' && (
              <button
                type="button"
                onClick={() => {
                  const target = openMore.church;
                  setOpenMore(null);
                  setRejectingId(target.id);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
              >
                Cancel Registration
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const target = openMore.church;
                setOpenMore(null);
                if (window.confirm(`${target.isActive ? 'Suspend' : 'Activate'} ${target.churchCode} (${target.name})?`)) {
                  toggleStatus(target);
                }
              }}
              className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
            >
              {openMore.church.isActive ? 'Suspend' : 'Activate'}
            </button>
            <button
              type="button"
              onClick={() => handleArchive(openMore.church)}
              className="w-full text-left px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
            >
              Archive
            </button>
          </div>
        )}

        {viewingChurch && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            onClick={() => setViewingChurch(null)}
          >
            <div
              className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
              data-testid="church-details-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-start gap-4 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-lg text-slate-900">
                    Church Details — {viewingChurch.churchCode} ({viewingChurch.name})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {[viewingChurch.address, viewingChurch.city, viewingChurch.district, viewingChurch.state].filter(Boolean).join(', ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingChurch(null)}
                  className="px-2.5 py-1 text-xs font-medium rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-slate-500">Registration Status</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{viewingChurch.registrationStatus}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-slate-500">Operational Status</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{viewingChurch.isActive ? 'ACTIVE' : 'SUSPENDED'}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-slate-500">Admin Portal URL</div>
                  <a
                    href={`/admin/${viewingChurch.churchCode.toLowerCase()}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono font-semibold text-indigo-700 hover:underline mt-0.5 block break-all"
                  >
                    /admin/{viewingChurch.churchCode.toLowerCase()}
                  </a>
                </div>
              </div>
              <div className="text-xs space-y-2">
                <div className="font-semibold text-slate-800">Assigned Admin Accounts</div>
                {viewingAdmins.length === 0 ? (
                  <div className="text-slate-500">No active admin accounts assigned.</div>
                ) : (
                  <ul className="space-y-2">
                    {viewingAdmins.map((a) => (
                      <li key={a.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-semibold text-slate-900">
                            ID: {a.id} — {a.fullName}
                          </div>
                          <div className="text-slate-500 mt-0.5">Phone: {a.phone} • Password: Stored securely (hashed)</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigator.clipboard.writeText(a.fullName)}
                            className="px-2 py-1 text-xs rounded border border-slate-300 text-slate-700 hover:bg-white"
                          >
                            Copy Username
                          </button>
                          <a
                            href={`/admin/${viewingChurch.churchCode.toLowerCase()}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 text-xs rounded bg-indigo-600 text-white hover:bg-indigo-700"
                          >
                            Open Portal
                          </a>
                          <button
                            type="button"
                            onClick={async () => {
                              const phoneInput = window.prompt(`Enter phone number for ${a.fullName} to reset password:`, a.phone || '');
                              if (!phoneInput || !phoneInput.trim()) return;
                              const res = await fetch(`${API_URL}/api/super-admin/churches/${viewingChurch.id}/admins/${a.id}/reset-password`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
                                body: JSON.stringify({ phone: phoneInput.trim() }),
                              });
                              const data = await res.json();
                              if (!res.ok) {
                                setError(data.message || data.error || 'Failed to reset password');
                                return;
                              }
                              setViewingChurch(null);
                              setProvisionedResult({
                                churchCode: viewingChurch.churchCode,
                                churchName: viewingChurch.name,
                                username: data.username,
                                tempPassword: data.tempPassword,
                                adminUrl: data.adminUrl || `/admin/${viewingChurch.churchCode.toLowerCase()}`,
                              });
                            }}
                            className="px-2 py-1 text-xs rounded border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                          >
                            Reset Password
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {adminChurch && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            onClick={() => setAdminChurch(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto space-y-4"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <div className="font-bold text-base text-slate-900">Assigned Admins — {adminChurch.churchCode} ({adminChurch.name})</div>
                <button onClick={() => setAdminChurch(null)} className="text-xs text-slate-500 hover:text-slate-800">Close</button>
              </div>
              {admins.length === 0 ? <div className="text-xs text-slate-500">No admins assigned.</div> : (
                <ul className="space-y-2 text-sm">
                  {admins.map((a) => (
                    <li key={a.id} className="flex justify-between items-center border-b border-slate-100 py-2">
                      <span className="text-slate-900 font-medium">
                        <span className="font-mono text-xs text-indigo-700 mr-2">ID: {a.id}</span>
                        {a.fullName} ({a.phone})
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleResetAdminPassword(a.id)}
                          className="text-xs text-indigo-600 hover:underline font-medium"
                        >
                          Reset Password
                        </button>
                        <button onClick={() => handleRevokeAdmin(a.id)} className="text-xs text-rose-600">Revoke</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={handleAssignAdmin} className="flex gap-2 pt-2">
                <input placeholder="Church Admin User ID" value={assignUserId} onChange={(e) => setAssignUserId(e.target.value)} className="border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 px-3 py-1.5 text-sm flex-1" />
                <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded text-xs font-medium">Assign Admin</button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
