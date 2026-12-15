'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

import { API_ORIGIN } from '@/lib/apiConfig';

const API_BASE = API_ORIGIN;

async function compressQrToSmallDataUrl(file: File, maxDim = 240, quality = 0.45): Promise<string> {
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

interface FinanceSummary {
  totalOfferings: number;
  totalDonations: number;
  totalExpenses: number;
  netBalance: number;
  counts?: { offerings: number; donations: number; expenses: number };
}

interface Offering {
  id: number;
  amount: string | number;
  category: string;
  paymentMethod: string;
  offeringDate: string;
  notes?: string | null;
}

interface Expense {
  id: number;
  category: string;
  description: string;
  amount: string | number;
  paymentMethod: string;
  expenseDate: string;
  isArchived: boolean;
  notes?: string | null;
}

export default function AdminFinancePage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [upiSaving, setUpiSaving] = useState(false);

  // Offering form
  const [offAmount, setOffAmount] = useState('');
  const [offCategory, setOffCategory] = useState('Sunday Offering');
  const [offMethod, setOffMethod] = useState('CASH');
  const [offDate, setOffDate] = useState(new Date().toISOString().slice(0, 10));
  const [offNotes, setOffNotes] = useState('');

  // Expense form
  const [expCategory, setExpCategory] = useState('Utilities');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expMethod, setExpMethod] = useState('BANK');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expNotes, setExpNotes] = useState('');
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);

  // Filters
  const [search, setSearch] = useState('');

  const authHeaders = () => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const headers = authHeaders();
      const [sumRes, offRes, expRes, setRes] = await Promise.all([
        fetch(`${API_BASE}/api/finance/summary`, { headers }),
        fetch(`${API_BASE}/api/finance/offerings`, { headers }),
        fetch(`${API_BASE}/api/finance/expenses${search ? `?search=${encodeURIComponent(search)}` : ''}`, { headers }),
        fetch(`${API_BASE}/api/settings`, { headers }),
      ]);
      if (!sumRes.ok || !offRes.ok || !expRes.ok) {
        throw new Error('Failed to load finance data. Please ensure you are logged in as Church Admin.');
      }
      setSummary(await sumRes.json());
      setOfferings(await offRes.json());
      setExpenses(await expRes.json());
      if (setRes.ok) {
        const s = await setRes.json();
        setUpiId(s.upiId || '');
        setUpiQrUrl(s.upiQrUrl || '');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load finance data');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const handleAddOffering = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/finance/offerings`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          amount: Number(offAmount),
          category: offCategory,
          paymentMethod: offMethod,
          offeringDate: offDate,
          notes: offNotes || undefined,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to record offering');
      }
      setOffAmount('');
      setOffNotes('');
      setNotice('Offering recorded successfully.');
      loadFinance();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to record offering');
    }
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const url = editingExpenseId
        ? `${API_BASE}/api/finance/expenses/${editingExpenseId}`
        : `${API_BASE}/api/finance/expenses`;
      const method = editingExpenseId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify({
          category: expCategory,
          description: expDesc,
          amount: Number(expAmount),
          paymentMethod: expMethod,
          expenseDate: expDate,
          notes: expNotes || undefined,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to save expense');
      }
      setEditingExpenseId(null);
      setExpDesc('');
      setExpAmount('');
      setExpNotes('');
      setNotice(editingExpenseId ? 'Expense updated successfully.' : 'Expense recorded successfully.');
      loadFinance();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save expense');
    }
  };

  const handleArchiveExpense = async (id: number) => {
    setNotice('');
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/finance/expenses/${id}/archive`, {
        method: 'PATCH',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Failed to archive expense');
      setNotice('Expense archived.');
      loadFinance();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to archive expense');
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/finance/report/csv`, { headers: authHeaders() });
      if (!res.ok) throw new Error('Failed to export CSV');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'finance-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to export CSV');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 text-[#0B1F3A]">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Church Finance Management</h1>
            <p className="text-sm text-[#0B1F3A]/70">Offerings, Expenses, Summary &amp; CSV Reports</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleExportCsv}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B1F3A] font-semibold text-sm hover:opacity-90"
            >
              Export CSV Report
            </button>
            <Link
              href="/admin"
              className="px-4 py-2 rounded-lg border border-[#0B1F3A]/20 text-sm font-medium hover:bg-white"
            >
              Back to Admin
            </Link>
          </div>
        </div>

        {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
        {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{notice}</div>}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500 uppercase">Total Offerings</div>
            <div className="text-2xl font-bold mt-1">₹{summary?.totalOfferings ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500 uppercase">Total Donations</div>
            <div className="text-2xl font-bold mt-1">₹{summary?.totalDonations ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500 uppercase">Total Expenses</div>
            <div className="text-2xl font-bold mt-1 text-rose-700">₹{summary?.totalExpenses ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500 uppercase">Net Balance</div>
            <div className="text-2xl font-bold mt-1 text-emerald-700">₹{summary?.netBalance ?? 0}</div>
          </div>
        </div>

        {/* Church UPI & QR Configuration */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 text-gray-900">
          <h2 className="font-semibold text-lg text-gray-900">Church UPI &amp; QR Configuration (காணிக்கை UPI)</h2>
          <p className="text-xs text-gray-700">Set your church&apos;s verified UPI ID and optional QR image URL so members can pay directly from the mobile app.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Church UPI ID (e.g. church@sbi)"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm text-gray-900"
            />
            <div className="space-y-1">
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const dataUrl = await compressQrToSmallDataUrl(file, 240, 0.45);
                    setUpiQrUrl(dataUrl);
                  } catch {
                    setError('Failed to compress QR image');
                  }
                }}
                className="border rounded-lg px-3 py-1.5 text-xs text-gray-900 w-full bg-slate-50"
              />
              {upiQrUrl ? (
                <img src={upiQrUrl} alt="UPI QR Preview" className="h-20 w-20 object-contain border rounded mt-1" />
              ) : null}
            </div>
            <button
              type="button"
              disabled={upiSaving || !upiId.trim()}
              onClick={async () => {
                setUpiSaving(true);
                setError('');
                setNotice('');
                try {
                  const res = await fetch(`${API_BASE}/api/settings`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('csim_token') || localStorage.getItem('token') || ''}`, ...(localStorage.getItem('admin_active_church_id') ? { 'X-Church-Id': localStorage.getItem('admin_active_church_id')! } : {}) },
                    body: JSON.stringify({ upiId: upiId.trim(), upiQrUrl: upiQrUrl.trim() }),
                  });
                  if (!res.ok) {
                    const errBody = await res.json().catch(() => ({}));
                    throw new Error(errBody.error || errBody.message || `Failed to save UPI settings (${res.status})`);
                  }
                  setNotice('Church UPI configuration saved.');
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : 'Failed to save UPI settings');
                } finally {
                  setUpiSaving(false);
                }
              }}
              className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {upiSaving ? 'Saving...' : 'Save UPI Config'}
            </button>
            {(upiId || upiQrUrl) && (
              <button
                type="button"
                disabled={upiSaving}
                onClick={async () => {
                  setUpiSaving(true);
                  setError('');
                  setNotice('');
                  try {
                    const res = await fetch(`${API_BASE}/api/settings`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('csim_token') || localStorage.getItem('token') || ''}`, ...(localStorage.getItem('admin_active_church_id') ? { 'X-Church-Id': localStorage.getItem('admin_active_church_id')! } : {}) },
                      body: JSON.stringify({ upiId: '', upiQrUrl: '' }),
                    });
                    if (!res.ok) throw new Error('Failed to remove UPI settings');
                    setUpiId('');
                    setUpiQrUrl('');
                    setNotice('Church UPI configuration removed.');
                  } catch (err: unknown) {
                    setError(err instanceof Error ? err.message : 'Failed to remove UPI settings');
                  } finally {
                    setUpiSaving(false);
                  }
                }}
                className="border border-rose-300 text-rose-700 px-3 py-2 rounded-lg text-sm font-medium"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {/* Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleAddOffering} className="bg-white p-5 rounded-xl border border-slate-300 space-y-3 text-black">
            <div>
              <h2 className="font-bold text-lg text-black">Record Offering (காணிக்கை பதிவு)</h2>
              <p className="text-xs text-slate-700">Use this to manually record cash or offline church offerings.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" step="0.01" required placeholder="Amount" value={offAmount} onChange={(e) => setOffAmount(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" />
              <input type="text" required placeholder="Category" value={offCategory} onChange={(e) => setOffCategory(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" />
              <select value={offMethod} onChange={(e) => setOffMethod(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                <option value="CASH">CASH</option>
                <option value="UPI">UPI</option>
                <option value="BANK">BANK</option>
              </select>
              <input type="date" required value={offDate} onChange={(e) => setOffDate(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" />
            </div>
            <input type="text" placeholder="Notes (optional)" value={offNotes} onChange={(e) => setOffNotes(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-sm font-medium">Add Offering</button>
          </form>

          <form onSubmit={handleSaveExpense} className="bg-white p-5 rounded-xl border border-slate-300 space-y-3 text-black">
            <div>
              <h2 className="font-bold text-lg text-black">{editingExpenseId ? 'Edit Expense' : 'Record Expense (செலவு பதிவு)'}</h2>
              <p className="text-xs text-slate-700">Use this to record church expenses (e.g. Electricity, Maintenance, Ministry).</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="text" required placeholder="Category" value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" />
              <input type="number" step="0.01" required placeholder="Amount" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" />
              <select value={expMethod} onChange={(e) => setExpMethod(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                <option value="BANK">BANK</option>
                <option value="CASH">CASH</option>
                <option value="UPI">UPI</option>
              </select>
              <input type="date" required value={expDate} onChange={(e) => setExpDate(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" />
            </div>
            <input type="text" required placeholder="Description" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" />
            <input type="text" placeholder="Notes (optional)" value={expNotes} onChange={(e) => setExpNotes(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-sm font-medium">
                {editingExpenseId ? 'Update Expense' : 'Add Expense'}
              </button>
              {editingExpenseId && (
                <button type="button" onClick={() => { setEditingExpenseId(null); setExpDesc(''); setExpAmount(''); }} className="px-4 py-2 rounded-lg border text-sm">
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Lists */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-lg">Expenses &amp; Offerings</h2>
            <input
              type="text"
              placeholder="Search expenses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border rounded-lg px-3 py-1.5 text-sm w-64"
            />
          </div>
          {loading ? (
            <div className="text-sm text-slate-500">Loading finance records...</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="font-medium text-sm text-slate-600 mb-2">Offerings ({offerings.length})</h3>
                {offerings.length === 0 ? (
                  <p className="text-sm text-slate-400">No offerings recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {offerings.map((o) => (
                      <div key={o.id} className="p-3 rounded-lg border border-slate-100 flex justify-between text-sm">
                        <div>
                          <div className="font-medium">{o.category}</div>
                          <div className="text-xs text-slate-500">{o.offeringDate.slice(0, 10)} • {o.paymentMethod}</div>
                        </div>
                        <div className="font-semibold text-emerald-700">+₹{o.amount}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-medium text-sm text-slate-600 mb-2">Expenses ({expenses.length})</h3>
                {expenses.length === 0 ? (
                  <p className="text-sm text-slate-400">No expenses recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {expenses.map((ex) => (
                      <div key={ex.id} className="p-3 rounded-lg border border-slate-100 flex justify-between items-center text-sm">
                        <div>
                          <div className="font-medium">{ex.description} ({ex.category})</div>
                          <div className="text-xs text-slate-500">{ex.expenseDate.slice(0, 10)} • {ex.paymentMethod}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-rose-700">-₹{ex.amount}</span>
                          <button
                            onClick={() => {
                              setEditingExpenseId(ex.id);
                              setExpCategory(ex.category);
                              setExpDesc(ex.description);
                              setExpAmount(String(ex.amount));
                              setExpMethod(ex.paymentMethod);
                              setExpDate(ex.expenseDate.slice(0, 10));
                              setExpNotes(ex.notes || '');
                            }}
                            className="text-xs text-blue-600 hover:underline"
                          >
                            Edit
                          </button>
                          <button onClick={() => handleArchiveExpense(ex.id)} className="text-xs text-slate-500 hover:underline">
                            Archive
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
