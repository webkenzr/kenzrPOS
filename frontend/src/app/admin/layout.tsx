'use client';

import { usePathname } from 'next/navigation';
import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { useAuthGuard } from '@/hooks/use-auth-guard';

function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const { checked } = useAuthGuard(['OWNER', 'ADMIN', 'CASHIER']);

  if (!checked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  return <ProtectedAdminLayout>{children}</ProtectedAdminLayout>;
}
