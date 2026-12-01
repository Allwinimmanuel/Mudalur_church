'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  backHref,
  backLabel = 'Back',
  icon,
  actions,
}: PageHeaderProps) {
  return (
    <div className="bg-gradient-to-r from-[#0B1F3A] to-[#1D4E89] text-white py-6 sm:py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {backHref && (
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-blue-200 hover:text-white text-sm mb-3 min-h-[44px] py-1 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{backLabel}</span>
          </Link>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {icon && <div className="p-2.5 bg-white/10 rounded-xl shrink-0">{icon}</div>}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-3xl font-bold truncate">{title}</h1>
              {subtitle && <p className="text-blue-100 text-xs sm:text-sm mt-0.5">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      </div>
    </div>
  );
}
