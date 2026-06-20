import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number | string): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 2,
  }).format(num);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export function formatTime(date: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export function getMinutesElapsed(date: string | Date): number {
  const now = new Date();
  const then = new Date(date);
  return Math.floor((now.getTime() - then.getTime()) / 60000);
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    PENDING: 'bg-gray-100 text-gray-800 border-gray-300',
    NEW: 'bg-blue-100 text-blue-800 border-blue-300',
    CONFIRMED: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    ACCEPTED: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    COOKING: 'bg-orange-100 text-orange-800 border-orange-300',
    READY: 'bg-green-100 text-green-800 border-green-300',
    SERVED: 'bg-purple-100 text-purple-800 border-purple-300',
    CANCELLED: 'bg-red-100 text-red-800 border-red-300',
    AVAILABLE: 'bg-green-100 text-green-800 border-green-300',
    OCCUPIED: 'bg-orange-100 text-orange-800 border-orange-300',
    RESERVED: 'bg-blue-100 text-blue-800 border-blue-300',
    CLEANING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    COMPLETED: 'bg-green-100 text-green-800 border-green-300',
    FAILED: 'bg-red-100 text-red-800 border-red-300',
    REFUNDED: 'bg-gray-100 text-gray-800 border-gray-300',
  };
  return colors[status] || 'bg-gray-100 text-gray-800 border-gray-300';
}
