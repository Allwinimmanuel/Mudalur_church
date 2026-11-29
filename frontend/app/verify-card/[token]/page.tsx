'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, XCircle, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';

interface VerifyResult {
  valid: boolean;
  reason?: string;
  churchName?: string;
  memberCode?: string;
  fullName?: string;
  status?: string;
  issuedAt?: string;
}

function VerifyCardContent() {
  const params = useParams<{ token: string }>();
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params?.token) return;
    api
      .get(`/members/verify/${params.token}`)
      .then((r) => setResult(r.data))
      .catch((err) => {
        setResult({
          valid: false,
          reason: err?.response?.data?.reason || 'Invalid or unknown membership card.',
        });
      })
      .finally(() => setLoading(false));
  }, [params?.token]);

  return (
    <div className="min-h-[75vh] bg-[#F8F5EE] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border-2 border-[#D4AF37]/40 overflow-hidden">
        <div className="bg-[#0B1F3A] text-white p-6 text-center">
          <ShieldCheck className="w-10 h-10 text-[#D4AF37] mx-auto mb-2" />
          <div className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-bold">
            C.S.I. St. Michael &amp; All Angels Church, Mudalur
          </div>
          <h1 className="text-xl font-serif font-bold mt-1">Membership Card Verification</h1>
        </div>

        <div className="p-8 text-center space-y-4 text-[#0B1F3A]">
          {loading ? (
            <p className="text-sm text-[#0B1F3A]/70">Verifying membership card...</p>
          ) : result?.valid ? (
            <>
              <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto" />
              <div className="text-lg font-bold text-green-700">Valid Church Member</div>
              <div className="bg-[#F8F5EE] p-4 rounded-xl text-sm space-y-1.5 text-left">
                <div><strong>Name:</strong> {result.fullName}</div>
                <div><strong>Member ID:</strong> <span className="font-mono">{result.memberCode}</span></div>
                <div><strong>Status:</strong> {result.status}</div>
                {result.issuedAt && (
                  <div><strong>Issued:</strong> {new Date(result.issuedAt).toLocaleDateString()}</div>
                )}
              </div>
            </>
          ) : (
            <>
              <XCircle className="w-14 h-14 text-red-600 mx-auto" />
              <div className="text-lg font-bold text-red-700">Card Invalid or Revoked</div>
              <p className="text-sm text-[#0B1F3A]/75">{result?.reason}</p>
            </>
          )}

          <div className="pt-4 border-t">
            <Link href="/" className="text-xs font-semibold underline">
              ← Return to Church Website
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerifyCardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[75vh] bg-[#F8F5EE] flex items-center justify-center px-4 py-12 text-sm text-[#0B1F3A]/70">
          Verifying membership card...
        </div>
      }
    >
      <VerifyCardContent />
    </Suspense>
  );
}
