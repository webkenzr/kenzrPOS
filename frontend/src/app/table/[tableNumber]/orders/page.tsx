'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Clock, ChefHat, CheckCircle2, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { orderApi } from '@/lib/api';
import { getTableSocket } from '@/lib/socket';
import { formatCurrency, formatTime, getStatusColor } from '@/lib/utils';

interface OrderItem {
  id: string;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
  notes?: string | null;
  menu: { name: string };
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  round: number;
  subtotal: string;
  tax: string;
  total: string;
  notes?: string | null;
  createdAt: string;
  items: OrderItem[];
  kitchenTicket?: { status: string } | null;
  payment?: { status: string } | null;
}

const statusSteps = ['PENDING', 'CONFIRMED', 'COOKING', 'READY', 'SERVED'];
const statusIcons: Record<string, any> = {
  PENDING: Clock,
  CONFIRMED: ChefHat,
  COOKING: ChefHat,
  READY: CheckCircle2,
  SERVED: Utensils,
};

export default function OrdersStatusPage({ params }: { params: Promise<{ tableNumber: string }> }) {
  const { tableNumber } = use(params);
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadOrders() {
    try {
      const res = await orderApi.getTableOrders(tableNumber);
      setOrders(res.data.data.orders);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
    const socket = getTableSocket();

    function onOrderUpdate() {
      loadOrders();
    }

    socket.on('order:created', onOrderUpdate);
    socket.on('order:updated', onOrderUpdate);
    socket.on('order:status-changed', onOrderUpdate);
    socket.on('payment:confirmed', onOrderUpdate);

    return () => {
      socket.off('order:created', onOrderUpdate);
      socket.off('order:updated', onOrderUpdate);
      socket.off('order:status-changed', onOrderUpdate);
      socket.off('payment:confirmed', onOrderUpdate);
    };
  }, [tableNumber]);

  const grandTotal = orders.reduce((sum, o) => sum + Number(o.total), 0);

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      <div className="sticky top-0 z-30 flex items-center gap-3 bg-white px-4 py-4 shadow-sm">
        <button onClick={() => router.push(`/table/${tableNumber}`)}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-bold">Your Orders</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-gray-400">No orders yet</p>
          <Button className="mt-4" onClick={() => router.push(`/table/${tableNumber}`)}>
            Order Now
          </Button>
        </div>
      ) : (
        <div className="space-y-4 p-4">
          {orders.map((order) => {
            const currentStepIndex = statusSteps.indexOf(order.status);
            const Icon = statusIcons[order.status] || Clock;

            return (
              <div key={order.id} className="rounded-xl bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">Round {order.round}</p>
                    <p className="text-xs text-gray-400">
                      {order.orderNumber} · {formatTime(order.createdAt)}
                    </p>
                  </div>
                  <Badge className={getStatusColor(order.status)} variant="outline">
                    <Icon className="mr-1 h-3 w-3" />
                    {order.status}
                  </Badge>
                </div>

                {order.status !== 'CANCELLED' && (
                  <div className="mt-3 flex items-center gap-1">
                    {statusSteps.map((step, idx) => (
                      <div key={step} className="flex flex-1 items-center">
                        <div
                          className={`h-1.5 flex-1 rounded-full ${
                            idx <= currentStepIndex ? 'bg-primary' : 'bg-gray-200'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 space-y-1 border-t pt-3">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span className="text-gray-600">
                        {item.quantity}x {item.menu.name}
                      </span>
                      <span className="text-gray-900">{formatCurrency(item.totalPrice)}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-2 flex justify-between border-t pt-2 font-semibold">
                  <span>Total</span>
                  <span className="text-primary">{formatCurrency(order.total)}</span>
                </div>

                {order.payment?.status === 'COMPLETED' && (
                  <Badge className="mt-2 border-green-300 bg-green-50 text-green-700" variant="outline">
                    ✓ Paid
                  </Badge>
                )}
              </div>
            );
          })}

          <div className="rounded-xl bg-primary/5 p-4">
            <div className="flex justify-between text-lg font-bold">
              <span>Grand Total</span>
              <span className="text-primary">{formatCurrency(grandTotal)}</span>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full"
            onClick={() => router.push(`/table/${tableNumber}`)}
          >
            Order More Items
          </Button>
        </div>
      )}
    </div>
  );
}
