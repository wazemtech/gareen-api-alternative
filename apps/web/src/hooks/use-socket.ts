'use client';

import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { RealtimeQrPayload, RealtimeStatusPayload } from '@gareen/shared';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001';

export function useInstanceSocket(instanceId?: string) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [liveQr, setLiveQr] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!instanceId) return;

    const token = localStorage.getItem('gareen_token');
    if (!token) return;

    const socket = io(SOCKET_URL, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token },
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('subscribe:instance', instanceId);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('instance:qr', (data: RealtimeQrPayload) => {
      if (data.instanceId === instanceId) {
        setLiveQr(data.qrCode);
        setLiveStatus(data.status);
      }
    });

    socket.on('instance:status', (data: RealtimeStatusPayload) => {
      if (data.instanceId === instanceId) {
        setLiveStatus(data.status);
        if (data.status === 'CONNECTED') {
          setLiveQr(null);
        }
      }
    });

    return () => {
      socket.emit('unsubscribe:instance', instanceId);
      socket.disconnect();
    };
  }, [instanceId]);

  return {
    socket: socketRef.current,
    isConnected,
    liveQr,
    liveStatus,
  };
}
