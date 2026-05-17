import { useEffect, useRef } from 'react';
import { useAppStore } from '../stores/appStore';
import { useTranscriptionStore } from '../stores/transcriptionStore';
import { TranscriptionPanel } from './TranscriptionPanel.tsx';
import { OrchestrateChatPanel } from './OrchestrateChatPanel.tsx';
import { PhrasesLibraryPanel } from './PhrasesLibraryPanel.tsx';
import { ControlBar } from './ControlBar.tsx';
import { useWebSocket } from '../hooks/useWebSocket';
import { useAudioCapture } from '../hooks/useAudioCapture';

export function MeetingView() {
  const { currentSessionId, startSession, isRecording, userId, audioInputDeviceId, audioCaptureSource } = useAppStore();
  const { setAudioStatus } = useTranscriptionStore();
  const { connect, disconnect, sendAudioChunk, startTranscription, stopTranscription } = useWebSocket();
  const shouldStartTranscriptionRef = useRef(false);
  const audioFormatRef = useRef<{ sampleRate: number; channelCount: number; deviceId: string | null; deviceLabel: string | null } | null>(null);

  const {
    isCapturing,
    error: audioCaptureError,
    deviceId,
    startCapture,
    stopCapture,
  } = useAudioCapture({
    sampleRate: 16000,
    channelCount: 1,
    deviceId: audioInputDeviceId,
    source: audioCaptureSource,
    onAudioData: (audioData) => {
      console.log(`[MeetingView] Sending audio chunk: ${audioData.byteLength} bytes`);
      sendAudioChunk(audioData);
    },
    onFormat: (format) => {
      audioFormatRef.current = format;
      console.log('Audio format:', format);
    },
    onError: (error) => {
      console.error('Audio capture error:', error);
      setAudioStatus({
        state: 'error',
        error: error.message,
      });
    },
  });

  useEffect(() => {
    // Start a new session when component mounts
    if (!currentSessionId) {
      const sessionId = crypto.randomUUID();
      startSession(sessionId);
    }

    // Connect to WebSocket
    connect();

    return () => {
      disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update audio status based on capture state
  useEffect(() => {
    if (audioCaptureError) {
      setAudioStatus({
        state: 'error',
        error: audioCaptureError,
      });
    } else if (isCapturing) {
      setAudioStatus({
        state: 'recording',
        device: audioFormatRef.current?.deviceLabel || deviceId || 'default',
      });
    } else {
      setAudioStatus({
        state: 'stopped',
        device: null,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCapturing, audioCaptureError, deviceId]);

  useEffect(() => {
    if (isRecording) {
      shouldStartTranscriptionRef.current = true;
      connect();
      
      // Start audio capture using Web Audio API
      startCapture().catch((error) => {
        console.error('Failed to start audio capture:', error);
        setAudioStatus({
          state: 'error',
          error: error instanceof Error ? error.message : 'Failed to start audio capture',
        });
      });
    } else {
      shouldStartTranscriptionRef.current = false;
      stopTranscription();
      stopCapture();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording]);

  useEffect(() => {
    if (isRecording && shouldStartTranscriptionRef.current && isCapturing) {
      const sampleRate = audioFormatRef.current?.sampleRate || 16000;
      console.log('Starting transcription with sampleRate:', sampleRate);
      
      startTranscription({
        userId,
        sessionId: currentSessionId,
        sampleRate,
      });
      shouldStartTranscriptionRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, isCapturing, currentSessionId, userId]);

  // If the user switches input device while recording, restart capture (microphone only)
  useEffect(() => {
    if (!isRecording) return;
    if (audioCaptureSource !== 'microphone') return;
    
    console.log('[MeetingView] Restarting capture due to device change');
    stopCapture();
    startCapture().catch((error) => {
      console.error('Failed to restart audio capture after device change:', error);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioInputDeviceId]);

  return (
    <div className="h-full flex flex-col bg-gray-900">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="text-2xl">🎙️</div>
            <div>
              <h1 className="text-xl font-bold text-white">Dana Whisper</h1>
              <p className="text-sm text-gray-400">AI Meeting Assistant</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-gray-500'}`} />
              <span className="text-sm text-gray-300">
                {isRecording ? 'Recording' : 'Paused'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Transcription Panel - Left Side */}
        <div className="flex-1 border-r border-gray-700">
          <TranscriptionPanel />
        </div>

        {/* Orchestrate Chat Panel - Right Side */}
        <div className="w-[420px]">
          <OrchestrateChatPanel />
        </div>
      </div>

      {/* Control Bar */}
      <ControlBar />

      <PhrasesLibraryPanel />
    </div>
  );
}

// Made with Bob