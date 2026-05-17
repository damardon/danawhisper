import { create } from 'zustand';

interface TranscriptionSegment {
  id: string;
  text: string;
  isFinal: boolean;
  confidence: number;
  timestamp: number;
  speaker?: string;
}

interface TranscriptionState {
  segments: TranscriptionSegment[];
  currentSegment: string;
  isConnected: boolean;
  isListening: boolean;
  audioState: 'starting' | 'recording' | 'stopped' | 'error';
  audioDevice: string | null;
  lastSpeechAt: number | null;
  lastError: string | null;
  audioMessage: string;
  
  // Actions
  addSegment: (segment: TranscriptionSegment) => void;
  updateCurrentSegment: (text: string) => void;
  clearSegments: () => void;
  setConnected: (connected: boolean) => void;
  setListening: (listening: boolean) => void;
  setAudioStatus: (status: {
    state: 'starting' | 'recording' | 'stopped' | 'error';
    device?: string | null;
    error?: string;
  }) => void;
  recordSpeechActivity: () => void;
  setLastError: (error: string | null) => void;
  resetAudioMonitor: () => void;
}

export const useTranscriptionStore = create<TranscriptionState>((set) => ({
  segments: [],
  currentSegment: '',
  isConnected: false,
  isListening: false,
  audioState: 'stopped',
  audioDevice: null,
  lastSpeechAt: null,
  lastError: null,
  audioMessage: 'Audio capture is idle.',

  addSegment: (segment) => set((state) => ({
    segments: [...state.segments, segment],
    currentSegment: '',
    lastSpeechAt: Date.now(),
  })),

  updateCurrentSegment: (text) => set({
    currentSegment: text,
    lastSpeechAt: text.trim() ? Date.now() : null,
  }),

  clearSegments: () => set({ segments: [], currentSegment: '' }),

  setConnected: (connected) => set({ isConnected: connected }),

  setListening: (listening) => set({ isListening: listening }),

  setAudioStatus: (status) => set((state) => {
    const audioState = status.state;
    const audioDevice = status.device ?? state.audioDevice;

    const audioMessage = (() => {
      switch (audioState) {
        case 'starting':
          return audioDevice
            ? `Starting microphone capture on ${audioDevice}.`
            : 'Starting microphone capture on the default device.';
        case 'recording':
          return audioDevice
            ? `Audio capture is live from ${audioDevice}.`
            : 'Audio capture is live.';
        case 'error':
          return status.error ? `Audio capture error: ${status.error}` : 'Audio capture error.';
        case 'stopped':
        default:
          return 'Audio capture is stopped.';
      }
    })();

    return {
      audioState,
      audioDevice,
      lastError: status.error ?? state.lastError,
      audioMessage,
    };
  }),

  recordSpeechActivity: () => set({
    lastSpeechAt: Date.now(),
    lastError: null,
  }),

  setLastError: (error) => set({ lastError: error }),

  resetAudioMonitor: () => set({
    isListening: false,
    audioState: 'stopped',
    audioDevice: null,
    lastSpeechAt: null,
    lastError: null,
    audioMessage: 'Audio capture is stopped.',
  }),
}));

// Made with Bob
