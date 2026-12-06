'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Home,
  Calendar,
  Megaphone,
  HeartHandshake,
  Music,
  Image as ImageIcon,
  ClipboardCheck,
  Wallet,
  UserCheck,
  ListOrdered,
  Building2,
} from 'lucide-react';

const ADMIN_LINKS = [
  { label: 'Dashboard', href: '/admin', icon: LayoutDashboard, exact: true },
  { label: 'Members', href: '/admin/members', icon: Users, exact: true },
  { label: 'Families', href: '/admin?tab=families', icon: Home },
  { label: 'Events', href: '/admin?tab=events', icon: Calendar },
  { label: 'Announcements', href: '/admin?tab=announcements', icon: Megaphone },
  { label: 'Prayer', href: '/admin?tab=prayer', icon: HeartHandshake },
  { label: 'Songs', href: '/admin?tab=songs', icon: Music },
  { label: 'Gallery', href: '/admin?tab=gallery', icon: ImageIcon },
  { label: 'Attendance', href: '/admin?tab=attendance', icon: ClipboardCheck },
  { label: 'Donations', href: '/admin?tab=donations', icon: Wallet },
  { label: 'Pastoral Visits', href: '/admin?tab=pastoral', icon: UserCheck },
  { label: 'Membership Approvals', href: '/admin/memberships', icon: UserCheck, exact: true },
  { label: 'Order of Service', href: '/admin/order-of-service', icon: ListOrdered, exact: true },
];

export function AdminNav() {
  const pathname = usePathname();
  const [churchInfo, setChurchInfo] = React.useState<{ churchCode: string; name: string } | null>(null);

  React.useEffect(() => {
    const token = localStorage.getItem('csim_token') || localStorage.getItem('token');
    if (!token) return;
    const apiOrigin = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5055').replace(/\/api\/?$/, '');
    fetch(`${apiOrigin}/api/churches/my-memberships`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const approved = (d?.memberships || []).filter((m: { approvalStatus: string }) => m.approvalStatus === 'APPROVED');
        if (approved.length > 0) {
          const saved = Number(localStorage.getItem('admin_active_church_id'));
          const match = approved.find((m: { church: { id: number } }) => m.church.id === saved) || approved[0];
          setChurchInfo(match.church);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="bg-[#0B1F3A] text-white border-b border-[#D4AF37]/30">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <Building2 className="w-5 h-5 text-[#D4AF37]" />
          <span className="font-bold text-sm sm:text-base">
            {churchInfo?.name || 'Church Connect'}
          </span>
          <span className="text-[11px] font-bold bg-[#D4AF37] text-[#0B1F3A] px-2 py-0.5 rounded-md">
            {churchInfo?.churchCode || 'PORTAL'}
          </span>
        </div>
        <span className="text-xs text-slate-300">Church Admin Portal</span>
      </div>

      <nav className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center gap-1.5">
        {ADMIN_LINKS.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname === '/admin' && item.href === '/admin';
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-[#D4AF37] text-[#0B1F3A]'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
