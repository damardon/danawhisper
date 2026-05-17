import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranscriptionStore } from '../stores/transcriptionStore';

export function TranscriptionPanel() {
  const {
    segments,
    currentSegment,
    isConnected,
    isListening,
    audioState,
    audioDevice,
    audioChunkCount,
    lastAudioChunkAt,
    lastSpeechAt,
    lastError,
    audioMessage,
  } = useTranscriptionStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const status = useMemo(() => {
    if (lastError) {
      return {
        title: 'Transcription error',
        detail: lastError,
        badge: 'error',
        tone: 'border-red-500 bg-red-500/10 text-red-200',
      };
    }

    if (!isConnected) {
      return {
        title: 'Socket offline',
        detail: 'The transcription service is not connected yet.',
        badge: 'offline',
        tone: 'border-red-500 bg-red-500/10 text-red-200',
      };
    }

    if (!isListening) {
      return {
        title: 'Listening paused',
        detail: audioMessage || 'Recording is off. Turn it on to start checking the microphone input.',
        badge: 'paused',
        tone: 'border-gray-600 bg-gray-800 text-gray-200',
      };
    }

    if (audioState === 'error') {
      return {
        title: 'Audio capture error',
        detail: audioMessage,
        badge: 'error',
        tone: 'border-red-500 bg-red-500/10 text-red-200',
      };
    }

    if (audioState === 'starting') {
      return {
        title: 'Starting microphone',
        detail: audioMessage || 'Preparing the input device before the first audio packets arrive.',
        badge: 'starting',
        tone: 'border-yellow-500 bg-yellow-500/10 text-yellow-200',
      };
    }

    if (!audioChunkCount) {
      return {
        title: 'No audio input detected',
        detail: audioMessage || 'The service is connected, but no audio packets have arrived. Check the selected input device or OS mic permission.',
        badge: 'warning',
        tone: 'border-red-500 bg-red-500/10 text-red-200',
      };
    }

    const sinceAudio = lastAudioChunkAt ? now - lastAudioChunkAt : Number.POSITIVE_INFINITY;
    const sinceSpeech = lastSpeechAt ? now - lastSpeechAt : Number.POSITIVE_INFINITY;

    if (sinceSpeech < 4000) {
      return {
        title: 'Speech detected',
        detail: `${audioChunkCount} audio chunks received${audioDevice ? ` from ${audioDevice}` : ''} and STT heard recent speech.`,
        badge: 'live',
        tone: 'border-green-500 bg-green-500/10 text-green-200',
      };
    }

    if (sinceAudio < 4000) {
      return {
        title: 'Audio flowing',
        detail: `${audioChunkCount} audio chunks received${audioDevice ? ` from ${audioDevice}` : ''}. Waiting for speech.`,
        badge: 'streaming',
        tone: 'border-sky-500 bg-sky-500/10 text-sky-200',
      };
    }

    return {
      title: 'Audio stalled',
      detail: 'Audio was arriving, but nothing fresh has been received recently.',
      badge: 'stalled',
      tone: 'border-amber-500 bg-amber-500/10 text-amber-200',
    };
  }, [audioChunkCount, audioDevice, audioMessage, audioState, isConnected, isListening, lastAudioChunkAt, lastError, lastSpeechAt, now]);

  useEffect(() => {
    // Auto-scroll to bottom when new segments arrive
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [segments, currentSegment]);

  return (
    <div className="h-full flex flex-col bg-gray-900">
      <div className="bg-gray-800 px-6 py-4 border-b border-gray-700">
        <h2 className="text-lg font-semibold text-white">Live Transcription</h2>
        <p className="text-sm text-gray-400">Real-time meeting transcript</p>
        <div className={`mt-3 rounded-xl border px-4 py-3 ${status.tone}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">{status.title}</p>
              <p className="text-xs opacity-90 mt-1">{status.detail}</p>
            </div>
            <span className="text-[11px] uppercase tracking-[0.18em] opacity-75">
              {status.badge}
            </span>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
      >
        {segments.length === 0 && !currentSegment && (
          <div className="flex items-center justify-center h-full text-gray-500">
            <div className="text-center">
              <div className="text-4xl mb-2">🎤</div>
              <p>Start recording to see transcription</p>
            </div>
          </div>
        )}

        {segments.map((segment) => (
          <div
            key={segment.id}
            className="bg-gray-800 rounded-lg p-4 border border-gray-700"
          >
            <div className="flex items-start justify-between mb-2">
              <span className="text-xs text-gray-400">
                {new Date(segment.timestamp).toLocaleTimeString()}
              </span>
              <span className="text-xs text-purple-400">
                {Math.round(segment.confidence * 100)}% confident
              </span>
            </div>
            <p className="text-white leading-relaxed">{segment.text}</p>
          </div>
        ))}

        {currentSegment && (
          <div className="bg-gray-800 rounded-lg p-4 border border-purple-500 border-dashed">
            <div className="flex items-center mb-2">
              <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse mr-2" />
              <span className="text-xs text-gray-400">Listening...</span>
            </div>
            <p className="text-gray-300 leading-relaxed italic">{currentSegment}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// Made with Bob
