'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Menu, X, Cross, LogIn } from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About Church' },
  { href: '/history', label: 'Church History' },
  { href: '/leadership', label: 'Leadership' },
  { href: '/worship', label: 'Worship Services' },
  { href: '/songs', label: 'Songs' },
  { href: '/events', label: 'Events & Festivals' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/contact', label: 'Contact' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-[#0B1F3A]/95 backdrop-blur border-b border-[#D4AF37]/30 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center text-[#D4AF37]">
              <Cross className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-serif font-bold tracking-wide text-white">
                C.S.I. ST. MICHAEL &amp; ALL ANGELS
              </div>
              <div className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
                Mudalur, Tamil Nadu
              </div>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center gap-5 text-sm font-medium">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-white/85 hover:text-[#D4AF37] transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 bg-[#D4AF37] text-[#0B1F3A] px-3 py-1.5 rounded-md font-semibold hover:bg-[#e5c252] transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Member Login
            </Link>
            <Link
              href="/admin/login"
              className="inline-flex items-center gap-1 border border-[#D4AF37]/70 text-[#D4AF37] px-3 py-1.5 rounded-md font-semibold hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Admin
            </Link>
          </nav>

          <button
            onClick={() => setOpen(!open)}
            className="xl:hidden p-2 rounded-md text-white hover:bg-white/10"
            aria-label="Toggle Menu"
          >
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="xl:hidden bg-[#0B1F3A] border-t border-[#D4AF37]/20 px-4 py-4 space-y-2">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block py-2 text-sm text-white/90 hover:text-[#D4AF37] border-b border-white/10"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="mt-3 flex items-center justify-center gap-2 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2.5 rounded-md font-semibold"
          >
            <LogIn className="w-4 h-4" />
            Member Login
          </Link>
          <Link
            href="/admin/login"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-2 border border-[#D4AF37] text-[#D4AF37] px-4 py-2.5 rounded-md font-semibold"
          >
            Admin Login
          </Link>
        </div>
      )}
    </header>
  );
}
