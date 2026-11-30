'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  X,
  LogIn,
  Home,
  Info,
  BookOpen,
  Users,
  Church,
  Music,
  Calendar,
  HeartHandshake,
  Radio,
  Image as ImageIcon,
  Phone,
  Shield,
  Bell,
} from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/about', label: 'About Church', icon: Info },
  { href: '/history', label: 'Church History', icon: BookOpen },
  { href: '/leadership', label: 'Leadership', icon: Users },
  { href: '/worship', label: 'Worship Services', icon: Church },
  { href: '/bible', label: 'Bible', icon: BookOpen },
  { href: '/songs/aaradhanai-geethangal', label: 'Songs', icon: Music },
  { href: '/events', label: 'Events & Festivals', icon: Calendar },
  { href: '/prayer-points', label: 'Prayer Points', icon: HeartHandshake },
  { href: '/announcements', label: 'Announcements', icon: Bell },
  { href: '/live', label: 'LIVE', icon: Radio },
  { href: '/gallery', label: 'Gallery', icon: ImageIcon },
  { href: '/contact', label: 'Contact', icon: Phone },
];

const BOTTOM_NAV = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/events', label: 'Events', icon: Calendar },
  { href: '/live', label: 'Live', icon: Radio },
  { href: '/songs/aaradhanai-geethangal', label: 'Songs', icon: Music },
  { href: '/prayer-points', label: 'Prayer', icon: HeartHandshake },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-50 bg-[#0B1F3A]/95 backdrop-blur border-b border-[#D4AF37]/30 text-white shadow-md">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 h-16">
            <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-2 shrink-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full bg-gradient-to-br from-[#D4AF37]/25 to-[#D4AF37]/5 border border-[#D4AF37] flex items-center justify-center text-[#D4AF37] shadow-inner">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v20" />
                  <path d="M7 8h10" />
                  <circle cx="12" cy="8" r="3.5" strokeOpacity="0.45" />
                </svg>
              </div>
              <div className="leading-tight min-w-0">
                <div className="text-xs sm:text-sm font-serif font-bold tracking-wide text-white truncate">
                  C.S.I. ST. MICHAEL &amp; ALL ANGELS
                </div>
                <div className="text-[10px] sm:text-[11px] uppercase tracking-widest text-[#D4AF37] truncate">
                  Mudalur, Tamil Nadu
                </div>
              </div>
            </Link>

            <nav className="hidden xl:flex items-center gap-3.5 text-[12.5px] font-medium whitespace-nowrap">
              {NAV_LINKS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`transition-colors whitespace-nowrap ${
                      active ? 'text-[#D4AF37] font-semibold' : 'text-white/85 hover:text-[#D4AF37]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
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
              className="xl:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md text-white hover:bg-white/10 shrink-0"
              aria-label="Toggle Menu"
              aria-expanded={open}
            >
              {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="xl:hidden bg-[#0B1F3A] border-t border-[#D4AF37]/20 px-4 py-4 space-y-1 max-h-[calc(100vh-4rem)] overflow-y-auto">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 min-h-[44px] px-2 rounded-lg text-sm border-b border-white/10 transition-colors ${
                    active ? 'text-[#D4AF37] font-semibold bg-white/5' : 'text-white/90 hover:text-[#D4AF37]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0 text-[#D4AF37]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="min-h-[44px] flex items-center justify-center gap-2 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2.5 rounded-lg font-semibold text-sm"
              >
                <LogIn className="w-4 h-4" />
                Member Login
              </Link>
              <Link
                href="/admin/login"
                onClick={() => setOpen(false)}
                className="min-h-[44px] flex items-center justify-center gap-2 border border-[#D4AF37] text-[#D4AF37] px-4 py-2.5 rounded-lg font-semibold text-sm"
              >
                <Shield className="w-4 h-4" />
                Admin Login
              </Link>
            </div>
          </div>
        )}
      </header>

      <nav
        aria-label="Mobile Bottom Navigation"
        className="xl:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B1F3A]/95 backdrop-blur border-t border-[#D4AF37]/30 text-white pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-14">
          {BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#D4AF37]' : 'text-white/80 hover:text-[#D4AF37]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
