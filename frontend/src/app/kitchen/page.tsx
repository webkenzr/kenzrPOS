'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ChefHat, LogOut, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { KitchenTicketCard } from '@/components/kitchen/kitchen-ticket-card';
import { kitchenApi } from '@/lib/api';
import { getKitchenSocket, disconnectKitchenSocket } from '@/lib/socket';
import { useAuthStore } from '@/store/auth.store';
import { useAuthGuard } from '@/hooks/use-auth-guard';
import { useToast } from '@/components/ui/use-toast';

interface Ticket {
  id: string;
  status: string;
  createdAt: string;
  minutesElapsed: number;
  order: any;
}

export default function KitchenDisplayPage() {
  const { checked, user } = useAuthGuard(['OWNER', 'ADMIN', 'KITCHEN']);
  const router = useRouter();
  const { toast } = useToast();
  const logout = useAuthStore((s) => s.logout);
  const accessToken = useAuthStore((s) => s.accessToken);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playSound = useCallback(() => {
    if (soundEnabled && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
  }, [soundEnabled]);

  const loadTickets = useCallback(async () => {
    try {
      const res = await kitchenApi.listTickets();
      setTickets(res.data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!checked || !accessToken) return;

    loadTickets();
    const socket = getKitchenSocket(accessToken);

    function onNewOrder() {
      playSound();
      loadTickets();
      toast({ title: '🔔 New Order!', description: 'A new order has arrived' });
    }

    function onTicketUpdate() {
      loadTickets();
    }

    socket.on('order:new', onNewOrder);
    socket.on('ticket:updated', onTicketUpdate);
    socket.on('order:item-added', onTicketUpdate);

    // Auto-refresh every 30s as backup
    const interval = setInterval(loadTickets, 30000);

    return () => {
      socket.off('order:new', onNewOrder);
      socket.off('ticket:updated', onTicketUpdate);
      socket.off('order:item-added', onTicketUpdate);
      clearInterval(interval);
    };
  }, [checked, accessToken, loadTickets, playSound, toast]);

  async function handleUpdateStatus(id: string, status: string) {
    try {
      await kitchenApi.updateStatus(id, { status });
      loadTickets();
    } catch {
      toast({ title: 'Error', description: 'Failed to update ticket', variant: 'destructive' });
    }
  }

  async function handleCancel(id: string) {
    if (!confirm('Cancel this order?')) return;
    try {
      await kitchenApi.updateStatus(id, { status: 'CANCELLED' });
      loadTickets();
    } catch {
      toast({ title: 'Error', description: 'Failed to cancel ticket', variant: 'destructive' });
    }
  }

  function handleLogout() {
    disconnectKitchenSocket();
    logout();
    router.push('/admin/login');
  }

  if (!checked) return null;

  // Sort by newest first per spec, but kitchen flow usually wants oldest-first (FIFO).
  // Spec says "Sort by newest" - showing newest first.
  const sortedTickets = [...tickets].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const activeCount = tickets.filter((t) => !['SERVED', 'CANCELLED'].includes(t.status)).length;

  return (
    <div className="min-h-screen bg-gray-100">
      <audio ref={audioRef} src="/notification.mp3" preload="auto" />

      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-gray-900 px-6 py-4 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <ChefHat className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-xl font-bold">Kitchen Display</h1>
            <p className="text-xs text-gray-400">{user?.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge className="bg-primary px-3 py-1.5 text-base">{activeCount} Active</Badge>
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-gray-800"
            onClick={() => setSoundEnabled((s) => !s)}
          >
            {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </Button>
          <Button variant="ghost" size="icon" className="text-white hover:bg-gray-800" onClick={handleLogout}>
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* Tickets Grid */}
      <main className="p-6">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : sortedTickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-gray-400">
            <ChefHat className="mb-4 h-16 w-16" />
            <p className="text-xl">No active orders</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sortedTickets.map((ticket) => (
              <KitchenTicketCard
                key={ticket.id}
                ticket={ticket as any}
                onUpdateStatus={handleUpdateStatus}
                onCancel={handleCancel}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
