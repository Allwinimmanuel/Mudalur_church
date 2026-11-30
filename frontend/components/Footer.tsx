'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { MapPin, Clock, Cross } from 'lucide-react';

export function Footer() {
  const year = useSyncExternalStore(
    () => () => {},
    () => new Date().getFullYear(),
    () => 2026
  );
  return (
    <footer className="bg-[#0B1F3A] text-white border-t border-[#D4AF37]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <div className="flex items-center gap-2 text-[#D4AF37] font-serif font-bold text-lg mb-3">
            <Cross className="w-5 h-5" />
            <span>C.S.I. St. Michael &amp; All Angels Church</span>
          </div>
          <p className="text-sm text-white/75 leading-relaxed">
            Mudalur, Thoothukudi District, Tamil Nadu, India. A historic Christian congregation
            rooted in faith, worship, fellowship, and service.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#D4AF37] mb-3">
            Worship &amp; Location
          </h3>
          <ul className="space-y-2 text-sm text-white/80">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <span>Mudalur, Sathankulam Taluk, Thoothukudi District, Tamil Nadu 628702</span>
            </li>
            <li className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <span>Sunday Worship: Morning &amp; Evening Services (see Worship Schedule)</span>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#D4AF37] mb-3">
            Quick Links
          </h3>
          <div className="grid grid-cols-2 gap-2 text-sm text-white/80">
            <Link href="/about" className="hover:text-[#D4AF37]">About Church</Link>
            <Link href="/history" className="hover:text-[#D4AF37]">Church History</Link>
            <Link href="/songs" className="hover:text-[#D4AF37]">Songs &amp; Hymns</Link>
            <Link href="/events" className="hover:text-[#D4AF37]">Events &amp; Festivals</Link>
            <Link href="/gallery" className="hover:text-[#D4AF37]">Photo Gallery</Link>
            <Link href="/login" className="hover:text-[#D4AF37]">Member Portal</Link>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 text-center text-xs text-white/60 px-4">
        © {year} C.S.I. St. Michael and All Angels Church, Mudalur. Verified church photographs sourced from Wikimedia Commons (CC BY-SA) and church archives.
      </div>
    </footer>
  );
}
