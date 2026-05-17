import { create } from 'zustand';

interface AppState {
  isSetupComplete: boolean;
  userId: string | null;
  voiceProfileId: string | null;
  currentSessionId: string | null;
  isRecording: boolean;
  isMuted: boolean;
  isPhrasesLibraryOpen: boolean;
  audioInputDeviceId: string | null;
  audioCaptureSource: 'microphone' | 'system';
  
  // Actions
  setSetupComplete: (complete: boolean) => void;
  setUserId: (id: string) => void;
  setVoiceProfileId: (id: string) => void;
  startSession: (sessionId: string) => void;
  endSession: () => void;
  toggleRecording: () => void;
  toggleMute: () => void;
  openPhrasesLibrary: () => void;
  closePhrasesLibrary: () => void;
  togglePhrasesLibrary: () => void;
  setAudioInputDeviceId: (deviceId: string | null) => void;
  setAudioCaptureSource: (source: 'microphone' | 'system') => void;
  checkSetup: () => Promise<void>;
}

const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

export const useAppStore = create<AppState>((set) => ({
  isSetupComplete: false,
  userId: null,
  voiceProfileId: null,
  currentSessionId: null,
  isRecording: false,
  isMuted: false,
  isPhrasesLibraryOpen: false,
  audioInputDeviceId: localStorage.getItem('dana_audio_input_device_id'),
  audioCaptureSource: (localStorage.getItem('dana_audio_capture_source') as 'microphone' | 'system') || 'microphone',

  setSetupComplete: (complete) => set({ isSetupComplete: complete }),
  
  setUserId: (id) => set({ userId: id }),
  
  setVoiceProfileId: (id) => set({ voiceProfileId: id }),
  
  startSession: (sessionId) => set({ 
    currentSessionId: sessionId,
    isRecording: false,
    isMuted: false,
  }),
  
  endSession: () => set({ 
    currentSessionId: null,
    isRecording: false,
    isMuted: false,
    isPhrasesLibraryOpen: false,
  }),
  
  toggleRecording: () => set((state) => ({ 
    isRecording: !state.isRecording 
  })),
  
  toggleMute: () => set((state) => ({ 
    isMuted: !state.isMuted 
  })),

  openPhrasesLibrary: () => set({ isPhrasesLibraryOpen: true }),

  closePhrasesLibrary: () => set({ isPhrasesLibraryOpen: false }),

  togglePhrasesLibrary: () => set((state) => ({
    isPhrasesLibraryOpen: !state.isPhrasesLibraryOpen,
  })),

  setAudioInputDeviceId: (deviceId) => {
    if (deviceId) {
      localStorage.setItem('dana_audio_input_device_id', deviceId);
    } else {
      localStorage.removeItem('dana_audio_input_device_id');
    }
    set({ audioInputDeviceId: deviceId });
  },

  setAudioCaptureSource: (source) => {
    localStorage.setItem('dana_audio_capture_source', source);
    set({ audioCaptureSource: source });
  },
  
  checkSetup: async () => {
    const userId = localStorage.getItem('dana_user_id');
    const voiceProfileId = localStorage.getItem('dana_voice_profile_id');

    if (!userId) {
      return;
    }

    try {
      const response = await fetch(`${apiBaseUrl}/voice/profiles/${encodeURIComponent(userId)}`);

      if (!response.ok) {
        if (response.status === 404) {
          localStorage.removeItem('dana_voice_profile_id');
          set({
            isSetupComplete: false,
            userId,
            voiceProfileId: null,
          });
        }
        return;
      }

      const profile = await response.json() as { id?: string };
      const resolvedVoiceProfileId = profile?.id || voiceProfileId || null;

      if (resolvedVoiceProfileId) {
        localStorage.setItem('dana_voice_profile_id', resolvedVoiceProfileId);
      }

      set({
        isSetupComplete: true,
        userId,
        voiceProfileId: resolvedVoiceProfileId,
      });
    } catch (error) {
      console.warn('Failed to hydrate setup state from backend:', error);
      if (voiceProfileId) {
        set({
          isSetupComplete: true,
          userId,
          voiceProfileId,
        });
      }
    }
  },
}));

// Made with Bob
