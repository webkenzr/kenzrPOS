'use client';

import { useEffect, useState, useCallback } from 'react';
import Image from 'next/image';
import { CreditCard, Smartphone, Wallet, Banknote, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { orderApi, paymentApi } from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';

interface UnpaidOrder {
  id: string;
  orderNumber: string;
  status: string;
  total: string;
  createdAt: string;
  table: { name: string; tableNumber: string };
  payment?: { id: string; status: string; method: string } | null;
}

const paymentMethods = [
  { value: 'CASH', label: 'Cash', icon: Banknote },
  { value: 'PROMPTPAY', label: 'PromptPay', icon: Smartphone },
  { value: 'CARD', label: 'Card', icon: CreditCard },
  { value: 'EWALLET', label: 'E-Wallet', icon: Wallet },
];

export default function PaymentsPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<UnpaidOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<UnpaidOrder | null>(null);
  const [selectedMethod, setSelectedMethod] = useState('CASH');
  const [qrData, setQrData] = useState<string | null>(null);
  const [currentPaymentId, setCurrentPaymentId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await orderApi.list({ status: 'READY', limit: 50 });
      const readyOrders = res.data.data;
      const res2 = await orderApi.list({ status: 'CONFIRMED', limit: 50 });
      const res3 = await orderApi.list({ status: 'COOKING', limit: 50 });
      setOrders([...readyOrders, ...res2.data.data, ...res3.data.data].filter((o: any) => !o.payment || o.payment.status !== 'COMPLETED'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  function openPaymentDialog(order: UnpaidOrder) {
    setSelectedOrder(order);
    setSelectedMethod('CASH');
    setQrData(null);
    setCurrentPaymentId(null);
  }

  async function handleCreatePayment() {
    if (!selectedOrder) return;
    setProcessing(true);
    try {
      const res = await paymentApi.create({
        orderId: selectedOrder.id,
        method: selectedMethod,
      });
      setCurrentPaymentId(res.data.data.id);
      if (selectedMethod === 'PROMPTPAY') {
        setQrData(res.data.data.promptpayQr);
      } else {
        // Cash/Card/Ewallet - confirm immediately
        await handleConfirmPayment(res.data.data.id);
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to create payment',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  }

  async function handleConfirmPayment(paymentId?: string) {
    const id = paymentId || currentPaymentId;
    if (!id) return;
    setProcessing(true);
    try {
      await paymentApi.confirm(id);
      toast({ title: 'Payment confirmed!', description: 'Order marked as paid' });
      setSelectedOrder(null);
      loadOrders();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to confirm payment',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
      <p className="text-gray-500">Process payments for active orders</p>

      {loading ? (
        <div className="mt-12 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">{order.table.name}</p>
                    <p className="text-xs text-gray-400">#{order.orderNumber}</p>
                  </div>
                  <Badge className={getStatusColor(order.status)} variant="outline">
                    {order.status}
                  </Badge>
                </div>
                <p className="mt-3 text-2xl font-bold text-primary">{formatCurrency(order.total)}</p>
                <p className="text-xs text-gray-400">{formatDate(order.createdAt)}</p>
                <Button className="mt-4 w-full" onClick={() => openPaymentDialog(order)}>
                  Process Payment
                </Button>
              </CardContent>
            </Card>
          ))}
          {orders.length === 0 && (
            <p className="col-span-full py-12 text-center text-gray-400">No unpaid orders</p>
          )}
        </div>
      )}

      <Dialog open={!!selectedOrder} onOpenChange={() => setSelectedOrder(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Payment - {selectedOrder?.table.name}</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-sm text-gray-500">Amount Due</p>
                <p className="text-3xl font-bold text-primary">{formatCurrency(selectedOrder.total)}</p>
              </div>

              {!qrData ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    {paymentMethods.map((method) => {
                      const Icon = method.icon;
                      return (
                        <button
                          key={method.value}
                          onClick={() => setSelectedMethod(method.value)}
                          className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 transition-colors ${
                            selectedMethod === method.value
                              ? 'border-primary bg-primary/5'
                              : 'border-gray-200'
                          }`}
                        >
                          <Icon className="h-6 w-6" />
                          <span className="text-sm font-medium">{method.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <Button className="w-full" onClick={handleCreatePayment} disabled={processing}>
                    {processing
                      ? 'Processing...'
                      : selectedMethod === 'PROMPTPAY'
                      ? 'Generate QR Code'
                      : 'Confirm Payment'}
                  </Button>
                </>
              ) : (
                <div className="flex flex-col items-center gap-4">
                  <Image src={qrData} alt="PromptPay QR" width={250} height={250} className="rounded-lg border" />
                  <p className="text-sm text-gray-500">Scan with banking app to pay</p>
                  <Button className="w-full" onClick={() => handleConfirmPayment()} disabled={processing}>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    {processing ? 'Confirming...' : 'Confirm Payment Received'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
