'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminMembersRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/admin');
  }, [router]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#0B1F3A]/70">
      Redirecting to Admin Dashboard...
    </div>
  );
}
