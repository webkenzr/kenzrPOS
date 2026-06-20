'use client';

import { useEffect, useState, useCallback } from 'react';
import Image from 'next/image';
import { Plus, Pencil, Trash2, Search, ImageOff, Upload, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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
import { menuApi, categoryApi, uploadApi } from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface Menu {
  id: string;
  name: string;
  description?: string | null;
  price: string;
  image?: string | null;
  isAvailable: boolean;
  isPopular: boolean;
  categoryId: string;
  category: { id: string; name: string };
}

interface Category {
  id: string;
  name: string;
}

export default function MenusPage() {
  const { toast } = useToast();
  const [menus, setMenus] = useState<Menu[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Menu | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
    price: '',
    categoryId: '',
    isAvailable: true,
    isPopular: false,
  });

  const loadMenus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await menuApi.list({
        page,
        limit: 12,
        search: search || undefined,
        categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
      });
      setMenus(res.data.data);
      setTotalPages(res.data.pagination.totalPages);
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter]);

  useEffect(() => {
    categoryApi.list().then((res) => setCategories(res.data.data));
  }, []);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  function openCreate() {
    setEditing(null);
    setForm({
      name: '',
      description: '',
      price: '',
      categoryId: categories[0]?.id || '',
      isAvailable: true,
      isPopular: false,
    });
    setImagePreview(null);
    setDialogOpen(true);
  }

  function openEdit(menu: Menu) {
    setEditing(menu);
    setForm({
      name: menu.name,
      description: menu.description || '',
      price: menu.price,
      categoryId: menu.categoryId,
      isAvailable: menu.isAvailable,
      isPopular: menu.isPopular,
    });
    setImagePreview(
      menu.image ? (menu.image.startsWith('http') ? menu.image : `${API_URL.replace('/api', '')}${menu.image}`) : null
    );
    setDialogOpen(true);
  }

  async function handleImageUpload(file: File) {
    setUploading(true);
    try {
      const res = await uploadApi.uploadMenuImage(file);
      const imagePath = res.data.data.imagePath;
      setImagePreview(`${API_URL.replace('/api', '')}${imagePath}`);

      if (editing) {
        await menuApi.updateImage(editing.id, imagePath);
      }
      return imagePath;
    } catch {
      toast({ title: 'Error', description: 'Failed to upload image', variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const data = { ...form, price: parseFloat(form.price) };
      if (editing) {
        await menuApi.update(editing.id, data);
        toast({ title: 'Menu item updated' });
      } else {
        await menuApi.create(data);
        toast({ title: 'Menu item created' });
      }
      setDialogOpen(false);
      loadMenus();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Operation failed',
        variant: 'destructive',
      });
    }
  }

  async function toggleAvailability(menu: Menu) {
    try {
      await menuApi.updateAvailability(menu.id, !menu.isAvailable);
      loadMenus();
    } catch {
      toast({ title: 'Error', description: 'Failed to update', variant: 'destructive' });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await menuApi.delete(deleteId);
      toast({ title: 'Menu item deleted' });
      loadMenus();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    } finally {
      setDeleteId(null);
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Menu Items</h1>
          <p className="text-gray-500">Manage your restaurant menu</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" /> Add Menu Item
        </Button>
      </div>

      <div className="mt-6 flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search menu items..."
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select
          value={categoryFilter}
          onValueChange={(v) => {
            setCategoryFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="mt-12 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {menus.map((menu) => {
              const imageUrl = menu.image
                ? menu.image.startsWith('http')
                  ? menu.image
                  : `${API_URL.replace('/api', '')}${menu.image}`
                : null;
              return (
                <Card key={menu.id} className="overflow-hidden">
                  <div className="relative h-36 bg-gray-100">
                    {imageUrl ? (
                      <Image src={imageUrl} alt={menu.name} fill className="object-cover" sizes="250px" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-gray-300">
                        <ImageOff className="h-10 w-10" />
                      </div>
                    )}
                    {menu.isPopular && (
                      <Badge className="absolute left-2 top-2 bg-orange-500">Popular</Badge>
                    )}
                  </div>
                  <CardContent className="p-4">
                    <p className="text-xs text-gray-400">{menu.category.name}</p>
                    <p className="font-semibold text-gray-900">{menu.name}</p>
                    <p className="mt-1 font-bold text-primary">{formatCurrency(menu.price)}</p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Switch
                          checked={menu.isAvailable}
                          onCheckedChange={() => toggleAvailability(menu)}
                        />
                        <span className="text-xs text-gray-500">
                          {menu.isAvailable ? 'Available' : 'Unavailable'}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => openEdit(menu)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-7 w-7"
                          onClick={() => setDeleteId(menu.id)}
                        >
                          <Trash2 className="h-3 w-3 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {menus.length === 0 && (
            <p className="mt-12 text-center text-gray-400">No menu items found</p>
          )}

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="icon"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-gray-600">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Menu Item' : 'New Menu Item'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex justify-center">
              <label className="relative flex h-32 w-32 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-gray-300 bg-gray-50">
                {imagePreview ? (
                  <Image src={imagePreview} alt="preview" fill className="object-cover" />
                ) : (
                  <div className="flex flex-col items-center text-gray-400">
                    <Upload className="h-6 w-6" />
                    <span className="mt-1 text-xs">{uploading ? 'Uploading...' : 'Upload'}</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleImageUpload(e.target.files[0]);
                  }}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Price (฿)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label>Available</Label>
              <Switch
                checked={form.isAvailable}
                onCheckedChange={(checked) => setForm({ ...form, isAvailable: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Mark as Popular</Label>
              <Switch
                checked={form.isPopular}
                onCheckedChange={(checked) => setForm({ ...form, isPopular: checked })}
              />
            </div>
            <DialogFooter>
              <Button type="submit">{editing ? 'Save Changes' : 'Create Item'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Menu Item</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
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
