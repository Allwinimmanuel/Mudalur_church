'use client';

import React, { useEffect, useState } from 'react';
import { Building2, Plus, CheckCircle2, XCircle } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com';

interface Church {
  id: number;
  churchCode: string;
  name: string;
  denomination?: string;
  state: string;
  district: string;
  city: string;
  pastorName?: string;
  isActive: boolean;
}

export default function SuperAdminPortal() {
  const [churches, setChurches] = useState<Church[]>([]);
  const [name, setName] = useState('');
  const [denomination, setDenomination] = useState('CSI');
  const [state, setState] = useState('Tamil Nadu');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [pastorName, setPastorName] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadChurches = async () => {
    try {
      const res = await fetch(`${API_URL}/api/super-admin/churches`, { credentials: 'include' });
      const data = await res.json();
      if (res.ok) setChurches(data.churches || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadChurches();
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    const res = await fetch(`${API_URL}/api/super-admin/churches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name, denomination, state, district, city, pastorName }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(`Registered ${data.church.name} (${data.church.churchCode})`);
      setName('');
      setDistrict('');
      setCity('');
      setPastorName('');
      loadChurches();
    } else {
      setStatusMsg(data.message || 'Failed to register church (Super Admin login required).');
    }
  };

  const toggleStatus = async (church: Church) => {
    await fetch(`${API_URL}/api/super-admin/churches/${church.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ isActive: !church.isActive }),
    });
    loadChurches();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-10 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Building2 className="w-8 h-8 text-[#D4AF37]" />
            <div>
              <h1 className="text-xl font-bold">Church Connect — Central Super Admin</h1>
              <p className="text-xs text-slate-300">India-Wide Multi-Church Onboarding &amp; Management</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleRegister} className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
          <h2 className="text-lg font-bold text-[#0B1F3A] flex items-center gap-2">
            <Plus className="w-5 h-5 text-[#D4AF37]" /> Register New Church
          </h2>
          {statusMsg ? <p className="text-sm font-semibold text-[#0B1F3A] bg-amber-50 p-3 rounded-xl">{statusMsg}</p> : null}
          <div className="grid sm:grid-cols-3 gap-3">
            <input className="border rounded-xl px-3 py-2 text-sm" placeholder="Church Name *" value={name} onChange={(e) => setName(e.target.value)} required />
            <input className="border rounded-xl px-3 py-2 text-sm" placeholder="Denomination (e.g. CSI)" value={denomination} onChange={(e) => setDenomination(e.target.value)} />
            <input className="border rounded-xl px-3 py-2 text-sm" placeholder="Pastor Name" value={pastorName} onChange={(e) => setPastorName(e.target.value)} />
            <input className="border rounded-xl px-3 py-2 text-sm" placeholder="State *" value={state} onChange={(e) => setState(e.target.value)} required />
            <input className="border rounded-xl px-3 py-2 text-sm" placeholder="District *" value={district} onChange={(e) => setDistrict(e.target.value)} required />
            <input className="border rounded-xl px-3 py-2 text-sm" placeholder="City *" value={city} onChange={(e) => setCity(e.target.value)} required />
          </div>
          <button type="submit" className="bg-[#D4AF37] text-[#0B1F3A] font-bold text-sm px-5 py-2.5 rounded-xl">
            Generate Church ID &amp; Register
          </button>
        </form>

        <div className="bg-white rounded-2xl p-6 border border-slate-200">
          <h2 className="text-lg font-bold text-[#0B1F3A] mb-4">Registered Churches ({churches.length})</h2>
          <div className="space-y-3">
            {churches.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50">
                <div>
                  <span className="text-xs font-bold bg-[#0B1F3A] text-[#D4AF37] px-2.5 py-1 rounded-md mr-2">{c.churchCode}</span>
                  <span className="font-bold text-[#0B1F3A]">{c.name}</span>
                  <p className="text-xs text-slate-500 mt-1">{c.city}, {c.district}, {c.state}</p>
                </div>
                <button
                  onClick={() => toggleStatus(c)}
                  className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg ${c.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}
                >
                  {c.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  {c.isActive ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
