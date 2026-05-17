import { useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useTranscriptionStore } from '../stores/transcriptionStore';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

// React 18 StrictMode (DEV) mounts, unmounts, then mounts again.
// If we connect on mount and disconnect on unmount, you'll see an immediate disconnect.
// We keep a tiny shared socket + refcount so the StrictMode cleanup doesn't tear down the
// connection unless nothing is using it.
let sharedSocket: Socket | null = null;
let sharedConsumers = 0;
let sharedDisconnectTimer: ReturnType<typeof setTimeout> | null = null;

export function useWebSocket() {
  const socketRef = useRef<Socket | null>(null);
  const {
    addSegment,
    updateCurrentSegment,
    setConnected,
    setListening,
    recordSpeechActivity,
    setLastError,
  } = useTranscriptionStore();

  const connect = useCallback(() => {
    sharedConsumers += 1;
    if (sharedDisconnectTimer) {
      clearTimeout(sharedDisconnectTimer);
      sharedDisconnectTimer = null;
    }

    if (sharedSocket) {
      socketRef.current = sharedSocket;
      if (!sharedSocket.connected) {
        sharedSocket.connect();
      }
      return;
    }

    if (socketRef.current) {
      if (!socketRef.current.connected) {
        socketRef.current.connect();
      }

      return;
    }

    const socket = io(WS_URL, {
      // Allow fallback to polling if websocket upgrade/proxy is flaky.
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    socket.on('connect', () => {
      console.log('WebSocket connected');
      setConnected(true);
    });

    socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      setConnected(false);
      setListening(false);
    });

    socket.on('connect_error', (err) => {
      console.error('WebSocket connect_error:', err?.message || err);
      setLastError(err?.message || 'WebSocket connection error');
      setConnected(false);
      setListening(false);
    });

    socket.on('error', (err) => {
      console.error('WebSocket error:', err);
      setLastError(typeof err === 'string' ? err : 'WebSocket error');
    });

    socket.on('transcription', (data: {
      text: string;
      isFinal: boolean;
      confidence: number;
      timestamp: number;
    }) => {
      recordSpeechActivity();
      if (data.isFinal) {
        addSegment({
          id: crypto.randomUUID(),
          text: data.text,
          isFinal: true,
          confidence: data.confidence,
          timestamp: data.timestamp,
        });
      } else {
        updateCurrentSegment(data.text);
      }
    });

    socket.on('transcription-error', (error: { error: string }) => {
      console.error('Transcription error:', error);
      setLastError(error.error);
      setListening(false);
    });

    socket.on('transcription-started', () => {
      console.log('Transcription started');
      setListening(true);
    });

    socket.on('transcription-stopped', () => {
      console.log('Transcription stopped');
      setListening(false);
    });

    socketRef.current = socket;
    sharedSocket = socket;
    // Zustand store functions are stable and don't need to be in dependencies
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const disconnect = useCallback(() => {
    sharedConsumers = Math.max(0, sharedConsumers - 1);
    socketRef.current = null;

    if (sharedConsumers > 0) {
      return;
    }

    // Debounce teardown so StrictMode's immediate remount won't flap the connection.
    if (sharedDisconnectTimer) {
      clearTimeout(sharedDisconnectTimer);
    }
    sharedDisconnectTimer = setTimeout(() => {
      if (sharedConsumers === 0 && sharedSocket) {
        sharedSocket.disconnect();
        sharedSocket = null;
        setConnected(false);
        setListening(false);
      }
      sharedDisconnectTimer = null;
    }, 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startTranscription = useCallback((options?: { userId?: string | null; sessionId?: string | null; sampleRate?: number | null }) => {
    if (!socketRef.current) {
      console.error('Socket not initialized');
      return;
    }

    const config = {
      language: 'en-US',
      model: 'en-US_BroadbandModel',
      userId: options?.userId || undefined,
      sessionId: options?.sessionId || undefined,
      sampleRate: options?.sampleRate ?? 16000, // Default to 16000 if not provided
    };

    console.log('Starting transcription with config:', config);
    socketRef.current.emit('start-transcription', config);
  }, []);

  const stopTranscription = useCallback(() => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('stop-transcription');
    setListening(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendAudioChunk = useCallback((audioData: ArrayBuffer) => {
    if (!socketRef.current) {
      console.warn('[WebSocket] Cannot send audio chunk: socket not connected');
      return;
    }
    console.log(`[WebSocket] Sending audio chunk: ${audioData.byteLength} bytes, socket connected: ${socketRef.current.connected}`);
    socketRef.current.emit('audio-chunk', audioData);
  }, []);

  return {
    connect,
    disconnect,
    startTranscription,
    stopTranscription,
    sendAudioChunk,
  };
}

// Made with Bob
