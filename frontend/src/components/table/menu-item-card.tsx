'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Plus, Minus, ImageOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatCurrency, cn } from '@/lib/utils';

interface MenuItemCardProps {
  menu: {
    id: string;
    name: string;
    description?: string | null;
    price: string | number;
    image?: string | null;
    isPopular?: boolean;
    isAvailable: boolean;
  };
  onAdd: (menuId: string, quantity: number, notes?: string) => void;
  apiUrl: string;
}

export function MenuItemCard({ menu, onAdd, apiUrl }: MenuItemCardProps) {
  const [quantity, setQuantity] = useState(1);
  const [showControls, setShowControls] = useState(false);
  const [adding, setAdding] = useState(false);

  const imageUrl = menu.image
    ? menu.image.startsWith('http')
      ? menu.image
      : `${apiUrl.replace('/api', '')}${menu.image}`
    : null;

  async function handleAdd() {
    setAdding(true);
    await onAdd(menu.id, quantity);
    setAdding(false);
    setQuantity(1);
    setShowControls(false);
  }

  return (
    <Card className={cn('overflow-hidden transition-opacity', !menu.isAvailable && 'opacity-50')}>
      <div className="relative h-36 w-full bg-gray-100">
        {imageUrl ? (
          <Image src={imageUrl} alt={menu.name} fill className="object-cover" sizes="200px" />
        ) : (
          <div className="flex h-full items-center justify-center text-gray-300">
            <ImageOff className="h-10 w-10" />
          </div>
        )}
        {menu.isPopular && (
          <span className="absolute left-2 top-2 rounded-full bg-orange-500 px-2 py-0.5 text-xs font-semibold text-white">
            🔥 Popular
          </span>
        )}
        {!menu.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <span className="rounded-md bg-white px-2 py-1 text-xs font-semibold">Sold Out</span>
          </div>
        )}
      </div>
      <div className="p-3">
        <h3 className="line-clamp-1 font-semibold text-gray-900">{menu.name}</h3>
        {menu.description && (
          <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">{menu.description}</p>
        )}
        <div className="mt-2 flex items-center justify-between">
          <span className="font-bold text-primary">{formatCurrency(menu.price)}</span>

          {menu.isAvailable && (
            <>
              {!showControls ? (
                <Button size="sm" className="h-8 w-8 rounded-full p-0" onClick={() => setShowControls(true)}>
                  <Plus className="h-4 w-4" />
                </Button>
              ) : (
                <div className="flex items-center gap-1">
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-7 w-7"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="w-5 text-center text-sm font-medium">{quantity}</span>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-7 w-7"
                    onClick={() => setQuantity((q) => q + 1)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
        {showControls && (
          <Button size="sm" className="mt-2 w-full" onClick={handleAdd} disabled={adding}>
            {adding ? 'Adding...' : `Add ${quantity} to cart`}
          </Button>
        )}
      </div>
    </Card>
  );
}
