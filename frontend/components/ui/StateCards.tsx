'use client';

import React from 'react';
import { AlertCircle, Inbox } from 'lucide-react';

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center shadow-sm">
      <div className="animate-spin w-8 h-8 border-4 border-[#1D4E89] border-t-transparent rounded-full mx-auto mb-3" />
      <p className="text-slate-600 text-sm sm:text-base font-medium">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center shadow-sm">
      <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
        {icon || <Inbox className="w-6 h-6" />}
      </div>
      <h2 className="text-base sm:text-lg font-bold text-slate-800">{title}</h2>
      {description && <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-red-700">
      <AlertCircle className="w-7 h-7 mx-auto mb-2 text-red-500" />
      <p className="font-semibold text-sm sm:text-base">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 px-4 py-2 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition"
        >
          Try Again
        </button>
      )}
    </div>
  );
}
