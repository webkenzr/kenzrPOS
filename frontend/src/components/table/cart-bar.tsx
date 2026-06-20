'use client';

import { useRouter } from 'next/navigation';
import { ShoppingCart } from 'lucide-react';
import { useCartStore } from '@/store/cart.store';
import { formatCurrency } from '@/lib/utils';

export function CartBar({ tableNumber }: { tableNumber: string }) {
  const router = useRouter();
  const { items, total, itemCount } = useCartStore();

  if (itemCount === 0) return null;

  return (
    <button
      onClick={() => router.push(`/table/${tableNumber}/cart`)}
      className="fixed bottom-4 left-4 right-4 z-40 flex items-center justify-between rounded-xl bg-primary px-5 py-4 text-white shadow-lg transition-transform active:scale-[0.98]"
    >
      <div className="flex items-center gap-3">
        <div className="relative">
          <ShoppingCart className="h-6 w-6" />
          <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-bold text-primary">
            {itemCount}
          </span>
        </div>
        <span className="font-semibold">View Cart</span>
      </div>
      <span className="text-lg font-bold">{formatCurrency(total)}</span>
    </button>
  );
}
