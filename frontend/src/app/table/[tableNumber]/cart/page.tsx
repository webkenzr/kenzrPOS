'use client';

import { useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { ArrowLeft, Plus, Minus, Trash2, ImageOff, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cartApi, orderApi } from '@/lib/api';
import { useCartStore } from '@/store/cart.store';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function CartPage({ params }: { params: Promise<{ tableNumber: string }> }) {
  const { tableNumber } = use(params);
  const router = useRouter();
  const { toast } = useToast();
  const { items, total } = useCartStore();
  const [orderNotes, setOrderNotes] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function updateQuantity(itemId: string, newQuantity: number) {
    setUpdatingId(itemId);
    try {
      await cartApi.updateItem(tableNumber, itemId, { quantity: newQuantity });
    } catch {
      toast({ title: 'Error', description: 'Failed to update item', variant: 'destructive' });
    } finally {
      setUpdatingId(null);
    }
  }

  async function removeItem(itemId: string) {
    setUpdatingId(itemId);
    try {
      await cartApi.removeItem(tableNumber, itemId);
    } catch {
      toast({ title: 'Error', description: 'Failed to remove item', variant: 'destructive' });
    } finally {
      setUpdatingId(null);
    }
  }

  async function placeOrder() {
    if (items.length === 0) return;
    setSubmitting(true);
    try {
      const res = await orderApi.checkoutFromCart(tableNumber, {
        notes: orderNotes || undefined,
        customerName: customerName || undefined,
      });
      toast({ title: 'Order placed!', description: `Order #${res.data.data.orderNumber} sent to kitchen` });
      router.push(`/table/${tableNumber}/orders`);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to place order',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const tax = total * 0.07;
  const grandTotal = total + tax;

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      <div className="sticky top-0 z-30 flex items-center gap-3 bg-white px-4 py-4 shadow-sm">
        <button onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-bold">Your Cart</h1>
        <span className="ml-auto flex items-center gap-1 text-xs text-gray-500">
          <Users className="h-3 w-3" /> Shared cart - Table {tableNumber}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-gray-400">Your cart is empty</p>
          <Button className="mt-4" onClick={() => router.push(`/table/${tableNumber}`)}>
            Browse Menu
          </Button>
        </div>
      ) : (
        <>
          <div className="space-y-3 p-4">
            {items.map((item) => {
              const imageUrl = item.menu.image
                ? item.menu.image.startsWith('http')
                  ? item.menu.image
                  : `${API_URL.replace('/api', '')}${item.menu.image}`
                : null;
              const isUpdating = updatingId === item.id;

              return (
                <div key={item.id} className="flex gap-3 rounded-lg bg-white p-3 shadow-sm">
                  <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md bg-gray-100">
                    {imageUrl ? (
                      <Image src={imageUrl} alt={item.menu.name} fill className="object-cover" sizes="64px" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-gray-300">
                        <ImageOff className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <h3 className="font-medium text-gray-900">{item.menu.name}</h3>
                      <button
                        onClick={() => removeItem(item.id)}
                        disabled={isUpdating}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {item.addedBy && <p className="text-xs text-gray-400">Added by {item.addedBy}</p>}
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-semibold text-primary">{formatCurrency(item.menu.price)}</span>
                      <div className="flex items-center gap-2">
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-7 w-7"
                          disabled={isUpdating}
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-5 text-center text-sm font-medium">{item.quantity}</span>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-7 w-7"
                          disabled={isUpdating}
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-3 px-4">
            <input
              placeholder="Your name (optional)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm"
            />
            <Textarea
              placeholder="Order notes (e.g. no spicy, extra napkins)"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              className="bg-white"
            />
          </div>

          <div className="mt-4 space-y-2 rounded-t-xl bg-white p-4">
            <div className="flex justify-between text-sm text-gray-500">
              <span>Subtotal</span>
              <span>{formatCurrency(total)}</span>
            </div>
            <div className="flex justify-between text-sm text-gray-500">
              <span>Tax (7%)</span>
              <span>{formatCurrency(tax)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-lg font-bold">
              <span>Total</span>
              <span className="text-primary">{formatCurrency(grandTotal)}</span>
            </div>
          </div>

          <div className="fixed bottom-0 left-0 right-0 z-40 bg-white p-4 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
            <Button className="w-full" size="lg" onClick={placeOrder} disabled={submitting}>
              {submitting ? 'Placing Order...' : `Place Order · ${formatCurrency(grandTotal)}`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
