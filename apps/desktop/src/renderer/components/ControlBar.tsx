import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../stores/appStore';
import { useTranscriptionStore } from '../stores/transcriptionStore';
import { useAudioInputs } from '../hooks/useAudioInputs';

export function ControlBar() {
  const {
    isRecording,
    isMuted,
    toggleRecording,
    toggleMute,
    endSession,
    togglePhrasesLibrary,
    audioInputDeviceId,
    setAudioInputDeviceId,
    audioCaptureSource,
    setAudioCaptureSource,
  } = useAppStore();
  const {
    isConnected,
    isListening,
    audioState,
    audioDevice,
    lastSpeechAt,
    lastError,
    audioMessage,
  } = useTranscriptionStore();
  const [now, setNow] = useState(Date.now());
  const { devices: audioInputs } = useAudioInputs(isRecording);
  const isHandsFree = (audioDevice || '').toLowerCase().includes('hands-free') || (audioDevice || '').toLowerCase().includes('ag audio');

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const monitor = useMemo(() => {
    if (lastError) {
      return {
        label: 'STT error',
        tone: 'text-red-300',
        dot: 'bg-red-500',
        detail: lastError,
      };
    }

    if (!isRecording) {
      return {
        label: 'Idle',
        tone: 'text-gray-300',
        dot: 'bg-gray-500',
        detail: 'Recording is paused.',
      };
    }

    if (audioState === 'error') {
      return {
        label: 'Audio error',
        tone: 'text-red-300',
        dot: 'bg-red-500',
        detail: audioMessage,
      };
    }

    if (audioState === 'starting') {
      return {
        label: 'Starting mic',
        tone: 'text-yellow-300',
        dot: 'bg-yellow-500',
        detail: audioMessage || 'Preparing the selected input device.',
      };
    }

    if (!isConnected) {
      return {
        label: 'Connecting',
        tone: 'text-yellow-300',
        dot: 'bg-yellow-500',
        detail: 'Waiting for the transcription socket to connect.',
      };
    }

    if (!isListening) {
      return {
        label: 'Listening',
        tone: 'text-yellow-300',
        dot: 'bg-yellow-500',
        detail: audioMessage,
      };
    }

    const sinceSpeech = lastSpeechAt ? now - lastSpeechAt : Number.POSITIVE_INFINITY;

    if (sinceSpeech < 4000) {
      return {
        label: 'Speech detected',
        tone: 'text-green-300',
        dot: 'bg-green-500',
        detail: audioDevice ? `Transcribing from ${audioDevice}` : 'Transcribing audio',
      };
    }

    return {
      label: 'Listening',
      tone: 'text-sky-300',
      dot: 'bg-sky-500',
      detail: audioDevice ? `Listening to ${audioDevice}` : 'Listening for speech',
    };
  }, [audioDevice, audioMessage, audioState, isConnected, isListening, isRecording, lastError, lastSpeechAt, now]);

  return (
    <div className="bg-gray-800 border-t border-gray-700 px-6 py-4">
      <div className="flex items-center justify-between">
        {/* Left side - Recording controls */}
        <div className="flex items-center space-x-4">
          <button
            onClick={toggleRecording}
            className={`
              flex items-center space-x-2 px-6 py-3 rounded-lg font-semibold transition-all transform hover:scale-105
              ${isRecording
                ? 'bg-red-500 hover:bg-red-600 text-white'
                : 'bg-green-500 hover:bg-green-600 text-white'
              }
            `}
          >
            <span className="text-xl">{isRecording ? '⏸️' : '▶️'}</span>
            <span>{isRecording ? 'Pause' : 'Start'} Recording</span>
          </button>

          <button
            onClick={toggleMute}
            className={`
              p-3 rounded-lg transition-all
              ${isMuted
                ? 'bg-red-500 hover:bg-red-600 text-white'
                : 'bg-gray-700 hover:bg-gray-600 text-white'
              }
            `}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            <span className="text-xl">{isMuted ? '🔇' : '🔊'}</span>
          </button>
        </div>

        {/* Center - Status indicators */}
        <div className="flex items-center space-x-6 text-sm">
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full animate-pulse ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className={isConnected ? 'text-gray-300' : 'text-red-300'}>
              {isConnected ? 'Socket connected' : 'Socket offline'}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-gray-400">Session:</span>
            <span className="text-purple-400 font-mono text-xs">Active</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full animate-pulse ${monitor.dot}`} />
            <div className="flex flex-col leading-tight">
              <span className={monitor.tone}>{monitor.label}</span>
              <span className="text-xs text-gray-400">{monitor.detail}</span>
            </div>
          </div>
        </div>

        {/* Right side - Session controls */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center gap-2 bg-gray-700 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setAudioCaptureSource('microphone')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                audioCaptureSource === 'microphone'
                  ? 'bg-sky-500 text-white'
                  : 'text-gray-300 hover:text-white'
              }`}
              title="Capturar micrófono"
            >
              🎤 Micrófono
            </button>
            <button
              type="button"
              onClick={() => setAudioCaptureSource('system')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                audioCaptureSource === 'system'
                  ? 'bg-sky-500 text-white'
                  : 'text-gray-300 hover:text-white'
              }`}
              title="Capturar audio del sistema (WASAPI Loopback)"
            >
              🔊 Sistema
            </button>
          </div>

          {audioCaptureSource === 'microphone' && (
            <select
              value={audioInputDeviceId || ''}
              onChange={(e) => setAudioInputDeviceId(e.target.value || null)}
              className="h-10 max-w-[240px] rounded-lg bg-gray-700 border border-gray-600 text-gray-100 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              title="Seleccionar micrófono"
            >
              <option value="">Micrófono por defecto</option>
              {audioInputs.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => {
              togglePhrasesLibrary();
            }}
            className="p-3 rounded-lg bg-gray-700 hover:bg-gray-600 text-white transition-all"
            title="Phrases Library"
          >
            <span className="text-xl">📚</span>
          </button>

          <button
            onClick={() => {
              if (confirm('Are you sure you want to end this session?')) {
                endSession();
              }
            }}
            className="px-4 py-3 rounded-lg bg-gray-700 hover:bg-red-600 text-white transition-all font-semibold"
          >
            End Session
          </button>
        </div>
      </div>

      {audioCaptureSource === 'microphone' && isHandsFree && (
        <div className="mt-3 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
          Bluetooth hands-free mic detected ("Hands-Free/AG Audio"). This mode sounds like a phone call and hurts transcription.
          Switch Windows input device to a non hands-free microphone (USB/cable) or choose a different input above.
        </div>
      )}

      {audioCaptureSource === 'system' && (
        <div className="mt-3 text-xs text-sky-200 bg-sky-500/10 border border-sky-500/20 rounded-lg px-3 py-2">
          <strong>Modo Sistema:</strong> Captura audio de salida del sistema usando WASAPI Loopback.
          Funciona con Teams, Discord, YouTube, etc. Requiere compilar: <code>dotnet build tools/wasapi-loopback</code>
        </div>
      )}
    </div>
  );
}

// Made with Bob
