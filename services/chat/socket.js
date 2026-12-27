import { io } from 'socket.io-client';
import { getStoredAuthToken } from '../auth/authStorage';

const SOCKET_URL = 'https://api.komindiystore.com';
let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ['websocket'],
      forceNew: true,
    });
  }
  return socket;
}

export async function connectSocket(target, current) {
  const token = await getStoredAuthToken();
  if (!token || !current() || target !== socket) return;
  target.auth = { token };
  if (!target.connected && !target.active) target.connect();
}

export function disconnectSocket(target = socket) {
  if (!target || target !== socket) return;
  socket = null;
  target.auth = {};
  // Disconnect even when reconnect timers are waiting for a network.
  target.disconnect();
}
