'use client';

import { useEffect, useState, useCallback } from 'react';
import { Search, Eye, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { orderApi } from '@/lib/api';
import { getAdminSocket } from '@/lib/socket';
import { useAuthStore } from '@/store/auth.store';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';

interface OrderItem {
  id: string;
  quantity: number;
  totalPrice: string;
  notes?: string | null;
  menu: { name: string };
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  round: number;
  total: string;
  notes?: string | null;
  customerName?: string | null;
  createdAt: string;
  table: { tableNumber: string; name: string };
  items: OrderItem[];
  payment?: { status: string; method: string } | null;
}

export default function OrdersPage() {
  const { toast } = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await orderApi.list({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        limit: 50,
      });
      setOrders(res.data.data);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();

    if (!accessToken) return;
    const socket = getAdminSocket(accessToken);
    socket.on('order:new', loadOrders);
    socket.on('order:updated', loadOrders);
    socket.on('ticket:updated', loadOrders);

    return () => {
      socket.off('order:new', loadOrders);
      socket.off('order:updated', loadOrders);
      socket.off('ticket:updated', loadOrders);
    };
  }, [loadOrders, accessToken]);

  async function handleCancelOrder(orderId: string) {
    if (!confirm('Cancel this order?')) return;
    try {
      await orderApi.updateStatus(orderId, { status: 'CANCELLED' });
      toast({ title: 'Order cancelled' });
      loadOrders();
      setSelectedOrder(null);
    } catch {
      toast({ title: 'Error', description: 'Failed to cancel order', variant: 'destructive' });
    }
  }

  const filteredOrders = orders.filter(
    (o) =>
      !search ||
      o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.table.tableNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.table.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
      <p className="text-gray-500">View and manage all orders</p>

      <div className="mt-6 flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search by order # or table..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="CONFIRMED">Confirmed</SelectItem>
            <SelectItem value="COOKING">Cooking</SelectItem>
            <SelectItem value="READY">Ready</SelectItem>
            <SelectItem value="SERVED">Served</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="mt-12 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {filteredOrders.map((order) => (
            <Card key={order.id}>
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex items-center gap-4">
                  <div>
                    <p className="font-semibold text-gray-900">{order.table.name}</p>
                    <p className="text-xs text-gray-400">
                      #{order.orderNumber} · Round {order.round} · {formatDate(order.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-gray-500">{order.items.length} items</span>
                  <span className="font-semibold text-primary">{formatCurrency(order.total)}</span>
                  <Badge className={getStatusColor(order.status)} variant="outline">
                    {order.status}
                  </Badge>
                  {order.payment && (
                    <Badge className={getStatusColor(order.payment.status)} variant="outline">
                      {order.payment.status === 'COMPLETED' ? '✓ Paid' : order.payment.status}
                    </Badge>
                  )}
                  <Button size="icon" variant="outline" onClick={() => setSelectedOrder(order)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {filteredOrders.length === 0 && (
            <p className="py-12 text-center text-gray-400">No orders found</p>
          )}
        </div>
      )}

      <Dialog open={!!selectedOrder} onOpenChange={() => setSelectedOrder(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Order #{selectedOrder?.orderNumber}</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Table</span>
                <span className="font-medium">{selectedOrder.table.name}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Status</span>
                <Badge className={getStatusColor(selectedOrder.status)} variant="outline">
                  {selectedOrder.status}
                </Badge>
              </div>
              {selectedOrder.customerName && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Customer</span>
                  <span className="font-medium">{selectedOrder.customerName}</span>
                </div>
              )}
              <div className="space-y-2 border-t pt-3">
                {selectedOrder.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span>
                      {item.quantity}x {item.menu.name}
                      {item.notes && <span className="block text-xs text-orange-600">📝 {item.notes}</span>}
                    </span>
                    <span>{formatCurrency(item.totalPrice)}</span>
                  </div>
                ))}
              </div>
              {selectedOrder.notes && (
                <div className="rounded-md bg-yellow-50 p-2 text-sm text-yellow-800">
                  Note: {selectedOrder.notes}
                </div>
              )}
              <div className="flex justify-between border-t pt-3 text-lg font-bold">
                <span>Total</span>
                <span className="text-primary">{formatCurrency(selectedOrder.total)}</span>
              </div>
              {!['SERVED', 'CANCELLED'].includes(selectedOrder.status) && (
                <Button
                  variant="outline"
                  className="w-full text-red-600 hover:bg-red-50"
                  onClick={() => handleCancelOrder(selectedOrder.id)}
                >
                  <X className="mr-2 h-4 w-4" /> Cancel Order
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
