'use client';

import { useState, useEffect, useCallback, use } from 'react';
import { Search, Users, Wifi, WifiOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MenuItemCard } from '@/components/table/menu-item-card';
import { CartBar } from '@/components/table/cart-bar';
import { categoryApi, menuApi, cartApi, tableApi } from '@/lib/api';
import { useCartStore } from '@/store/cart.store';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface Category {
  id: string;
  name: string;
}

interface Menu {
  id: string;
  name: string;
  description?: string | null;
  price: string | number;
  image?: string | null;
  isPopular: boolean;
  isAvailable: boolean;
  categoryId: string;
}

export default function TableOrderingPage({
  params,
}: {
  params: Promise<{ tableNumber: string }>;
}) {
  const { tableNumber } = use(params);
  const { toast } = useToast();
  const isConnected = useCartStore((s) => s.isConnected);

  const [tableName, setTableName] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [tableNotFound, setTableNotFound] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const tableRes = await tableApi.getByNumber(tableNumber);
        setTableName(tableRes.data.data.name);

        const [catRes, menuRes] = await Promise.all([
          categoryApi.list({ isActive: true }),
          menuApi.list({ isAvailable: true, limit: 100 }),
        ]);
        setCategories(catRes.data.data);
        setMenus(menuRes.data.data);
      } catch (error: any) {
        if (error.response?.status === 404) {
          setTableNotFound(true);
        }
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [tableNumber]);

  const handleAddToCart = useCallback(
    async (menuId: string, quantity: number, notes?: string) => {
      try {
        await cartApi.addItem(tableNumber, { menuId, quantity, notes });
        toast({ title: 'Added to cart', description: 'Item added successfully' });
      } catch (error) {
        toast({ title: 'Error', description: 'Failed to add item to cart', variant: 'destructive' });
      }
    },
    [tableNumber, toast]
  );

  const filteredMenus = menus.filter((menu) => {
    const matchesCategory = activeCategory === 'all' || menu.categoryId === activeCategory;
    const matchesSearch =
      !search ||
      menu.name.toLowerCase().includes(search.toLowerCase()) ||
      menu.description?.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (tableNotFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Table Not Found</h1>
        <p className="mt-2 text-gray-500">Please scan a valid QR code at your table.</p>
      </div>
    );
  }

  return (
    <div className="pb-28">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-white shadow-sm">
        <div className="flex items-center justify-between px-4 pt-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{tableName}</h1>
            <p className="text-xs text-gray-500">Table {tableNumber}</p>
          </div>
          <div className="flex items-center gap-2">
            {isConnected ? (
              <Badge variant="outline" className="gap-1 border-green-300 text-green-700">
                <Wifi className="h-3 w-3" /> Live
              </Badge>
            ) : (
              <Badge variant="outline" className="gap-1 border-gray-300 text-gray-500">
                <WifiOff className="h-3 w-3" /> Connecting
              </Badge>
            )}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search menu..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="scrollbar-hide flex gap-2 overflow-x-auto px-4 pb-3">
          <button
            onClick={() => setActiveCategory('all')}
            className={cn(
              'whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              activeCategory === 'all' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700'
            )}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                'whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
                activeCategory === cat.id ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700'
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Grid */}
      <div className="grid grid-cols-2 gap-3 p-4">
        {filteredMenus.map((menu) => (
          <MenuItemCard key={menu.id} menu={menu} onAdd={handleAddToCart} apiUrl={API_URL} />
        ))}
        {filteredMenus.length === 0 && (
          <div className="col-span-2 py-12 text-center text-gray-400">No items found</div>
        )}
      </div>

      <CartBar tableNumber={tableNumber} />
    </div>
  );
}
