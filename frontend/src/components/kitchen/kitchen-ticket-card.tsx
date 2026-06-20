'use client';

import { useEffect, useState } from 'react';
import { Clock, ChefHat, CheckCircle2, Utensils, XCircle, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface TicketItem {
  id: string;
  quantity: number;
  notes?: string | null;
  menu: { name: string; category?: { name: string } };
}

interface Ticket {
  id: string;
  status: string;
  createdAt: string;
  order: {
    orderNumber: string;
    round: number;
    notes?: string | null;
    table: { tableNumber: string; name: string };
    items: TicketItem[];
  };
}

const statusFlow: Record<string, { next: string; label: string; color: string }> = {
  NEW: { next: 'ACCEPTED', label: 'Accept Order', color: 'bg-blue-500 hover:bg-blue-600' },
  ACCEPTED: { next: 'COOKING', label: 'Start Cooking', color: 'bg-cyan-500 hover:bg-cyan-600' },
  COOKING: { next: 'READY', label: 'Mark Ready', color: 'bg-orange-500 hover:bg-orange-600' },
  READY: { next: 'SERVED', label: 'Mark Served', color: 'bg-green-500 hover:bg-green-600' },
};

const statusBorderColor: Record<string, string> = {
  NEW: 'border-blue-400',
  ACCEPTED: 'border-cyan-400',
  COOKING: 'border-orange-400',
  READY: 'border-green-400',
};

export function KitchenTicketCard({
  ticket,
  onUpdateStatus,
  onCancel,
}: {
  ticket: Ticket;
  onUpdateStatus: (id: string, status: string) => void;
  onCancel: (id: string) => void;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    function calc() {
      const seconds = Math.floor((Date.now() - new Date(ticket.createdAt).getTime()) / 1000);
      setElapsed(seconds);
    }
    calc();
    const interval = setInterval(calc, 1000);
    return () => clearInterval(interval);
  }, [ticket.createdAt]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const isUrgent = minutes >= 15;
  const isWarning = minutes >= 10 && minutes < 15;

  const action = statusFlow[ticket.status];

  return (
    <div
      className={cn(
        'flex flex-col rounded-xl border-4 bg-white shadow-md transition-all',
        statusBorderColor[ticket.status] || 'border-gray-300',
        isUrgent && 'animate-pulse border-red-500'
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between rounded-t-lg bg-gray-900 px-4 py-3 text-white">
        <div>
          <p className="text-lg font-bold">{ticket.order.table.name}</p>
          <p className="text-xs text-gray-300">
            #{ticket.order.orderNumber} · Round {ticket.order.round}
          </p>
        </div>
        <div
          className={cn(
            'flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-lg font-bold',
            isUrgent ? 'bg-red-500' : isWarning ? 'bg-orange-500' : 'bg-gray-700'
          )}
        >
          <Clock className="h-4 w-4" />
          {minutes}:{seconds.toString().padStart(2, '0')}
        </div>
      </div>

      {/* Items */}
      <div className="flex-1 space-y-2 p-4">
        {ticket.order.items.map((item) => (
          <div key={item.id} className="flex items-start gap-2 rounded-lg bg-gray-50 p-2">
            <span className="flex h-7 min-w-7 items-center justify-center rounded-md bg-primary px-1.5 text-sm font-bold text-white">
              {item.quantity}
            </span>
            <div className="flex-1">
              <p className="font-semibold text-gray-900">{item.menu.name}</p>
              {item.notes && <p className="text-xs italic text-orange-600">📝 {item.notes}</p>}
            </div>
          </div>
        ))}
        {ticket.order.notes && (
          <div className="rounded-lg bg-yellow-50 p-2 text-sm text-yellow-800">
            <span className="font-semibold">Order note:</span> {ticket.order.notes}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-2 border-t p-3">
        {action && (
          <Button
            className={cn('flex-1 text-white', action.color)}
            onClick={() => onUpdateStatus(ticket.id, action.next)}
          >
            {ticket.status === 'COOKING' && <Flame className="mr-1 h-4 w-4" />}
            {action.label}
          </Button>
        )}
        {ticket.status !== 'READY' && (
          <Button variant="outline" size="icon" onClick={() => onCancel(ticket.id)}>
            <XCircle className="h-4 w-4 text-red-500" />
          </Button>
        )}
      </div>
    </div>
  );
}
