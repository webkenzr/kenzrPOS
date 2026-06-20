'use client';

import { useEffect, useState } from 'react';
import {
  DollarSign,
  ShoppingBag,
  Users,
  TrendingUp,
  Flame,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardApi } from '@/lib/api';
import { getAdminSocket } from '@/lib/socket';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency } from '@/lib/utils';

interface Stats {
  salesToday: { total: number; count: number };
  salesMonth: { total: number; count: number };
  activeTables: number;
  openOrders: number;
  totalMenuItems: number;
  totalTables: number;
}

interface PopularMenu {
  menu: { name: string };
  totalQuantity: number;
  totalRevenue: number;
}

export default function DashboardPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [stats, setStats] = useState<Stats | null>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [popularMenus, setPopularMenus] = useState<PopularMenu[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadData() {
    try {
      const [statsRes, chartRes, popularRes] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getSalesChart({ period: 'week' }),
        dashboardApi.getPopularMenus({ limit: 5 }),
      ]);
      setStats(statsRes.data.data);
      setChartData(chartRes.data.data);
      setPopularMenus(popularRes.data.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();

    if (!accessToken) return;
    const socket = getAdminSocket(accessToken);

    function refresh() {
      loadData();
    }

    socket.on('order:new', refresh);
    socket.on('payment:completed', refresh);
    socket.on('order:updated', refresh);

    return () => {
      socket.off('order:new', refresh);
      socket.off('payment:completed', refresh);
      socket.off('order:updated', refresh);
    };
  }, [accessToken]);

  if (loading || !stats) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const cards = [
    {
      label: 'Sales Today',
      value: formatCurrency(stats.salesToday.total),
      sub: `${stats.salesToday.count} transactions`,
      icon: DollarSign,
      color: 'bg-green-500',
    },
    {
      label: 'Sales This Month',
      value: formatCurrency(stats.salesMonth.total),
      sub: `${stats.salesMonth.count} transactions`,
      icon: TrendingUp,
      color: 'bg-blue-500',
    },
    {
      label: 'Active Tables',
      value: `${stats.activeTables} / ${stats.totalTables}`,
      sub: 'Currently occupied',
      icon: Users,
      color: 'bg-orange-500',
    },
    {
      label: 'Open Orders',
      value: stats.openOrders.toString(),
      sub: 'In progress',
      icon: ShoppingBag,
      color: 'bg-purple-500',
    },
  ];

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
      <p className="text-gray-500">Overview of your restaurant performance</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label}>
              <CardContent className="flex items-center gap-4 p-6">
                <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${card.color} text-white`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">{card.label}</p>
                  <p className="text-xl font-bold text-gray-900">{card.value}</p>
                  <p className="text-xs text-gray-400">{card.sub}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Sales This Week</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', { weekday: 'short' })}
                  fontSize={12}
                />
                <YAxis fontSize={12} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelFormatter={(v) => new Date(v).toLocaleDateString()}
                />
                <Line type="monotone" dataKey="total" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-orange-500" />
              Popular Menu Items
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {popularMenus.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{item.menu?.name}</p>
                    <p className="text-xs text-gray-400">{item.totalQuantity} sold</p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-gray-700">
                  {formatCurrency(item.totalRevenue)}
                </span>
              </div>
            ))}
            {popularMenus.length === 0 && (
              <p className="py-4 text-center text-sm text-gray-400">No data yet</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
