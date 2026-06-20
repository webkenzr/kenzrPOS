'use client';

import { useEffect, useState, useCallback } from 'react';
import Image from 'next/image';
import { Plus, QrCode, Pencil, Trash2, Download, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { tableApi } from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';
import { getStatusColor } from '@/lib/utils';
import { getAdminSocket } from '@/lib/socket';
import { useAuthStore } from '@/store/auth.store';

interface TableData {
  id: string;
  tableNumber: string;
  name: string;
  capacity: number;
  floor: number;
  status: string;
  qrCode?: string | null;
}

export default function TablesPage() {
  const { toast } = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [tables, setTables] = useState<TableData[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [qrDialogTable, setQrDialogTable] = useState<TableData | null>(null);
  const [editing, setEditing] = useState<TableData | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState({ tableNumber: '', name: '', capacity: 4, floor: 1 });

  const loadTables = useCallback(async () => {
    setLoading(true);
    try {
      const res = await tableApi.list();
      setTables(res.data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTables();

    if (!accessToken) return;
    const socket = getAdminSocket(accessToken);
    socket.on('table:status-changed', loadTables);
    return () => {
      socket.off('table:status-changed', loadTables);
    };
  }, [loadTables, accessToken]);

  function openCreate() {
    setEditing(null);
    setForm({ tableNumber: '', name: '', capacity: 4, floor: 1 });
    setDialogOpen(true);
  }

  function openEdit(table: TableData) {
    setEditing(table);
    setForm({ tableNumber: table.tableNumber, name: table.name, capacity: table.capacity, floor: table.floor });
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await tableApi.update(editing.id, { name: form.name, capacity: form.capacity, floor: form.floor });
        toast({ title: 'Table updated' });
      } else {
        await tableApi.create(form);
        toast({ title: 'Table created with QR code' });
      }
      setDialogOpen(false);
      loadTables();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Operation failed',
        variant: 'destructive',
      });
    }
  }

  async function handleStatusChange(table: TableData, status: string) {
    try {
      await tableApi.updateStatus(table.id, status);
      loadTables();
    } catch {
      toast({ title: 'Error', description: 'Failed to update status', variant: 'destructive' });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await tableApi.delete(deleteId);
      toast({ title: 'Table deleted' });
      loadTables();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to delete',
        variant: 'destructive',
      });
    } finally {
      setDeleteId(null);
    }
  }

  async function handleRegenerateAll() {
    try {
      await tableApi.regenerateAllQR();
      toast({ title: 'All QR codes regenerated' });
      loadTables();
    } catch {
      toast({ title: 'Error', description: 'Failed to regenerate QR codes', variant: 'destructive' });
    }
  }

  function downloadQR(table: TableData) {
    if (!table.qrCode) return;
    const link = document.createElement('a');
    link.href = table.qrCode;
    link.download = `table-${table.tableNumber}-qr.png`;
    link.click();
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tables</h1>
          <p className="text-gray-500">Manage tables and QR codes</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRegenerateAll}>
            <RefreshCw className="mr-2 h-4 w-4" /> Regenerate All QR
          </Button>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add Table
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="mt-12 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tables.map((table) => (
            <Card key={table.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-lg font-bold text-gray-900">{table.name}</p>
                    <p className="text-xs text-gray-400">
                      Table {table.tableNumber} · Floor {table.floor} · {table.capacity} seats
                    </p>
                  </div>
                  <Badge className={getStatusColor(table.status)} variant="outline">
                    {table.status}
                  </Badge>
                </div>

                <Select value={table.status} onValueChange={(v) => handleStatusChange(table, v)}>
                  <SelectTrigger className="mt-3 h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AVAILABLE">Available</SelectItem>
                    <SelectItem value="OCCUPIED">Occupied</SelectItem>
                    <SelectItem value="RESERVED">Reserved</SelectItem>
                    <SelectItem value="CLEANING">Cleaning</SelectItem>
                  </SelectContent>
                </Select>

                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => setQrDialogTable(table)}>
                    <QrCode className="mr-1 h-3 w-3" /> QR Code
                  </Button>
                  <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => openEdit(table)}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    onClick={() => setDeleteId(table.id)}
                  >
                    <Trash2 className="h-3 w-3 text-red-500" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Table' : 'New Table'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!editing && (
              <div className="space-y-1.5">
                <Label>Table Number (e.g. T01)</Label>
                <Input
                  value={form.tableNumber}
                  onChange={(e) => setForm({ ...form, tableNumber: e.target.value.toUpperCase() })}
                  required
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Display Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Capacity</Label>
                <Input
                  type="number"
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Floor</Label>
                <Input
                  type="number"
                  value={form.floor}
                  onChange={(e) => setForm({ ...form, floor: parseInt(e.target.value) || 1 })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit">{editing ? 'Save Changes' : 'Create Table'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* QR Code Dialog */}
      <Dialog open={!!qrDialogTable} onOpenChange={() => setQrDialogTable(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{qrDialogTable?.name} - QR Code</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            {qrDialogTable?.qrCode ? (
              <Image src={qrDialogTable.qrCode} alt="QR Code" width={300} height={300} className="rounded-lg border" />
            ) : (
              <p className="text-gray-400">No QR code generated yet</p>
            )}
            <p className="text-sm text-gray-500">
              Scan to order from Table {qrDialogTable?.tableNumber}
            </p>
            {qrDialogTable && (
              <Button onClick={() => downloadQR(qrDialogTable)}>
                <Download className="mr-2 h-4 w-4" /> Download QR Code
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Table</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. Tables with active orders cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
