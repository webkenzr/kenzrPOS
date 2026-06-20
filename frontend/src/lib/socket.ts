import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

let tableSocket: Socket | null = null;
let kitchenSocket: Socket | null = null;
let adminSocket: Socket | null = null;

export function getTableSocket(): Socket {
  if (!tableSocket) {
    tableSocket = io(`${SOCKET_URL}/table`, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return tableSocket;
}

export function getKitchenSocket(token: string): Socket {
  if (!kitchenSocket) {
    kitchenSocket = io(`${SOCKET_URL}/kitchen`, {
      auth: { token },
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return kitchenSocket;
}

export function getAdminSocket(token: string): Socket {
  if (!adminSocket) {
    adminSocket = io(`${SOCKET_URL}/admin`, {
      auth: { token },
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return adminSocket;
}

export function disconnectTableSocket() {
  if (tableSocket) {
    tableSocket.disconnect();
    tableSocket = null;
  }
}

export function disconnectKitchenSocket() {
  if (kitchenSocket) {
    kitchenSocket.disconnect();
    kitchenSocket = null;
  }
}

export function disconnectAdminSocket() {
  if (adminSocket) {
    adminSocket.disconnect();
    adminSocket = null;
  }
}
