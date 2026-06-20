'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Tag,
  Grid3x3,
  Users,
  ClipboardList,
  CreditCard,
  LogOut,
  ChefHat,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { disconnectAdminSocket } from '@/lib/socket';

const navItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['OWNER', 'ADMIN', 'CASHIER'] },
  { href: '/admin/orders', label: 'Orders', icon: ClipboardList, roles: ['OWNER', 'ADMIN', 'CASHIER'] },
  { href: '/admin/categories', label: 'Categories', icon: Tag, roles: ['OWNER', 'ADMIN'] },
  { href: '/admin/menus', label: 'Menu Items', icon: UtensilsCrossed, roles: ['OWNER', 'ADMIN'] },
  { href: '/admin/tables', label: 'Tables', icon: Grid3x3, roles: ['OWNER', 'ADMIN', 'CASHIER'] },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard, roles: ['OWNER', 'ADMIN', 'CASHIER'] },
  { href: '/admin/users', label: 'Staff', icon: Users, roles: ['OWNER', 'ADMIN'] },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();

  function handleLogout() {
    disconnectAdminSocket();
    logout();
    router.push('/admin/login');
  }

  const visibleItems = navItems.filter((item) => !user || item.roles.includes(user.role));

  return (
    <aside className="flex h-screen w-64 flex-col border-r bg-white">
      <div className="flex items-center gap-2 border-b px-6 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white">
          <ChefHat className="h-5 w-5" />
        </div>
        <span className="text-lg font-bold text-gray-900">Restaurant POS</span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t p-4">
        <div className="mb-3 flex items-center gap-3 rounded-lg bg-gray-50 p-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
            {user?.name?.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-gray-900">{user?.name}</p>
            <p className="truncate text-xs text-gray-500">{user?.role}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
