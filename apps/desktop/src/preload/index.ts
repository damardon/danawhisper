import { contextBridge, ipcRenderer, desktopCapturer } from 'electron';

export interface SuggestionRequestPayload {
  context: string;
  userId: string;
  projectId?: string;
  voiceProfileId?: string;
  recentTranscript?: string;
  typicalPhrases?: Array<{
    phrase: string;
    translation?: string | null;
    category?: string | null;
    frequency?: number | null;
  }>;
  styleProfile?: Record<string, unknown>;
}

export interface SuggestionResponsePayload {
  suggestions: Array<{
    id: string;
    text: string;
    type: 'question' | 'statement' | 'proposal' | 'agreement' | 'disagreement';
    tone: 'formal' | 'neutral' | 'casual';
    reasoning: string;
    audioUrl: string;
    confidence: number;
    timestamp: number;
  }>;
  generatedAt: string;
}

export interface OrchestrateChatRequestPayload {
  message: string;
  threadId?: string | null;
  context?: {
    transcript?: string;
    recentTranscript?: string;
    typicalPhrases?: Array<{
      phrase: string;
      translation?: string | null;
      category?: string | null;
      frequency?: number | null;
    }>;
    styleProfile?: Record<string, unknown> | null;
  };
}

export interface OrchestrateChatResponsePayload {
  ok: boolean;
  reply?: string;
  threadId?: string;
  runId?: string;
  status?: string;
  error?: string;
}

export type ElectronListenerCleanup = () => void;

export interface AudioStatusPayload {
  state: 'starting' | 'recording' | 'stopped' | 'error';
  device?: string | null;
  audioChunkCount?: number;
  lastChunkBytes?: number;
  error?: string;
}

export interface VoiceTrainingStartRequest {
  userId: string;
  name: string;
  language?: string;
  gender?: 'male' | 'female' | 'neutral';
}

export interface VoiceTrainingStatusPayload {
  state: 'idle' | 'recording' | 'saving' | 'complete' | 'error';
  userId?: string;
  voiceProfileId?: string;
  audioChunkCount?: number;
  durationSeconds?: number;
  progress?: number;
  device?: string | null;
  message?: string;
  error?: string;
}

export interface VoiceTrainingResponsePayload {
  ok: boolean;
  voiceProfileId?: string;
  status?: VoiceTrainingStatusPayload;
  error?: string;
}

// ← AGREGAR ESTA INTERFAZ NUEVA
export interface DesktopSource {
  id: string;
  name: string;
  thumbnail: string;
}

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // WASAPI Loopback for system audio
  startWasapiCapture: () => ipcRenderer.invoke('wasapi:start'),
  stopWasapiCapture: () => ipcRenderer.invoke('wasapi:stop'),
  
  onAudioData: (callback: (data: ArrayBuffer) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: ArrayBuffer) => callback(data);
    ipcRenderer.on('audio:data', listener);
    return () => {
      ipcRenderer.removeListener('audio:data', listener);
    };
  },
  onAudioStatus: (callback: (status: AudioStatusPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: AudioStatusPayload) => callback(status);
    ipcRenderer.on('audio:status', listener);
    return () => {
      ipcRenderer.removeListener('audio:status', listener);
    };
  },

  // Voice training
  startVoiceTraining: (request: VoiceTrainingStartRequest) =>
    ipcRenderer.invoke('voice-training:start', request),
  stopVoiceTraining: () => ipcRenderer.invoke('voice-training:stop'),
  cancelVoiceTraining: () => ipcRenderer.invoke('voice-training:cancel'),
  onVoiceTrainingStatus: (callback: (status: VoiceTrainingStatusPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: VoiceTrainingStatusPayload) => callback(status);
    ipcRenderer.on('voice-training:status', listener);
    return () => {
      ipcRenderer.removeListener('voice-training:status', listener);
    };
  },

  // Transcription
  onTranscription: (callback: (text: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, text: string) => callback(text);
    ipcRenderer.on('transcription:update', listener);
    return () => {
      ipcRenderer.removeListener('transcription:update', listener);
    };
  },

  // Suggestions
  requestSuggestions: (request: SuggestionRequestPayload) =>
    ipcRenderer.invoke('suggestions:request', request),

  // watsonx Orchestrate ADK chat
  sendOrchestrateChat: (request: OrchestrateChatRequestPayload) =>
    ipcRenderer.invoke('orchestrate:chat-send', request),

  // Context management
  updateContext: (context: Record<string, unknown>) => 
    ipcRenderer.invoke('context:update', context),
  getContext: () => ipcRenderer.invoke('context:get'),

  // User preferences
  getPreferences: () => ipcRenderer.invoke('preferences:get'),
  updatePreferences: (prefs: Record<string, unknown>) => 
    ipcRenderer.invoke('preferences:update', prefs),
});

// Type definitions for the exposed API
export interface ElectronAPI {
  startWasapiCapture: () => Promise<{ ok: boolean }>;
  stopWasapiCapture: () => Promise<{ ok: boolean }>;
  onAudioData: (callback: (data: ArrayBuffer) => void) => ElectronListenerCleanup;
  onAudioStatus: (callback: (status: AudioStatusPayload) => void) => ElectronListenerCleanup;
  startVoiceTraining: (request: VoiceTrainingStartRequest) => Promise<VoiceTrainingResponsePayload>;
  stopVoiceTraining: () => Promise<VoiceTrainingResponsePayload>;
  cancelVoiceTraining: () => Promise<VoiceTrainingResponsePayload>;
  onVoiceTrainingStatus: (callback: (status: VoiceTrainingStatusPayload) => void) => ElectronListenerCleanup;
  onTranscription: (callback: (text: string) => void) => ElectronListenerCleanup;
  requestSuggestions: (request: SuggestionRequestPayload) => Promise<SuggestionResponsePayload>;
  sendOrchestrateChat: (request: OrchestrateChatRequestPayload) => Promise<OrchestrateChatResponsePayload>;
  updateContext: (context: Record<string, unknown>) => Promise<void>;
  getContext: () => Promise<unknown>;
  getPreferences: () => Promise<unknown>;
  updatePreferences: (prefs: Record<string, unknown>) => Promise<void>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

// Made with Bob
