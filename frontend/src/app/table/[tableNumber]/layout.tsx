'use client';

import { useEffect, use } from 'react';
import { getTableSocket } from '@/lib/socket';
import { useCartStore } from '@/store/cart.store';

export default function TableLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tableNumber: string }>;
}) {
  const { tableNumber } = use(params);
  const setTableNumber = useCartStore((s) => s.setTableNumber);
  const setCart = useCartStore((s) => s.setCart);
  const setConnected = useCartStore((s) => s.setConnected);

  useEffect(() => {
    setTableNumber(tableNumber);
    const socket = getTableSocket();

    function onConnect() {
      setConnected(true);
      socket.emit('table:join', { tableNumber });
    }

    function onDisconnect() {
      setConnected(false);
    }

    function onCartSync(data: any) {
      if (data.tableNumber === tableNumber || !data.tableNumber) {
        setCart({
          sessionId: data.sessionId,
          items: data.items || [],
          total: data.items?.reduce(
            (sum: number, item: any) => sum + Number(item.menu.price) * item.quantity,
            0
          ) || 0,
          itemCount: data.items?.reduce((sum: number, item: any) => sum + item.quantity, 0) || 0,
        });
      }
    }

    function onCartUpdated(data: any) {
      setCart(data);
    }

    function onCartCleared(data: any) {
      setCart(data);
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('cart:sync', onCartSync);
    socket.on('cart:updated', onCartUpdated);
    socket.on('cart:cleared', onCartCleared);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('cart:sync', onCartSync);
      socket.off('cart:updated', onCartUpdated);
      socket.off('cart:cleared', onCartCleared);
    };
  }, [tableNumber, setTableNumber, setCart, setConnected]);

  return <div className="min-h-screen bg-gray-50">{children}</div>;
}
