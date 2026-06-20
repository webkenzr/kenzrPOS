import { create } from 'zustand';

export interface CartItemData {
  id: string;
  menuId: string;
  quantity: number;
  notes?: string;
  addedBy?: string;
  menu: {
    id: string;
    name: string;
    price: string | number;
    image?: string;
    category: { id: string; name: string };
  };
}

interface CartState {
  tableNumber: string | null;
  sessionId: string | null;
  items: CartItemData[];
  total: number;
  itemCount: number;
  isConnected: boolean;
  setTableNumber: (tableNumber: string) => void;
  setCart: (data: { sessionId: string; items: CartItemData[]; total: number; itemCount: number }) => void;
  setConnected: (connected: boolean) => void;
  reset: () => void;
}

export const useCartStore = create<CartState>((set) => ({
  tableNumber: null,
  sessionId: null,
  items: [],
  total: 0,
  itemCount: 0,
  isConnected: false,
  setTableNumber: (tableNumber) => set({ tableNumber }),
  setCart: (data) =>
    set({
      sessionId: data.sessionId,
      items: data.items,
      total: data.total,
      itemCount: data.itemCount,
    }),
  setConnected: (connected) => set({ isConnected: connected }),
  reset: () => set({ items: [], total: 0, itemCount: 0, sessionId: null }),
}));
