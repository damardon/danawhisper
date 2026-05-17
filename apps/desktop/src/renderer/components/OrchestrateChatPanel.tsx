import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../stores/appStore';
import { useTranscriptionStore } from '../stores/transcriptionStore';

type ChatRole = 'assistant' | 'user' | 'system';

interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: number;
}

interface PhraseContextItem {
  phrase: string;
  translation?: string | null;
  category?: string | null;
  frequency?: number | null;
}

interface StyleProfileContext extends Record<string, unknown> {
  preferredLength?: string;
  formalityLevel?: number;
  directness?: number;
  vocabularyLevel?: string;
  wordsPerMinute?: number;
  pauseFrequency?: string;
  pauseDuration?: string;
  argumentationStyle?: string;
  questionFrequency?: number;
  sampleCount?: number;
  idiomaticExpressions?: string[];
  openingPatterns?: string[];
  closingPatterns?: string[];
}

const quickPrompts = [
  'Help me respond to the last point more politely.',
  'Give me a concise follow-up I can say next.',
  'Summarize the current discussion in one sentence.',
];

const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

function createMessage(role: ChatRole, content: string): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    timestamp: Date.now(),
  };
}

function buildTranscriptContext(
  segments: Array<{ text: string; speaker?: string; isFinal: boolean }>,
  currentSegment: string,
) {
  const finalSegments = segments
    .filter((segment) => segment.isFinal)
    .slice(-10)
    .map((segment) => `${segment.speaker ? `${segment.speaker}: ` : ''}${segment.text}`.trim())
    .filter(Boolean);

  const liveSegment = currentSegment.trim()
    ? [`Live: ${currentSegment.trim()}`]
    : [];

  const recentSegments = [...finalSegments.slice(-5), ...liveSegment];

  return {
    transcript: finalSegments.join('\n'),
    recentTranscript: recentSegments.join('\n'),
  };
}

async function loadTypicalPhrases(userId: string): Promise<PhraseContextItem[]> {
  const response = await fetch(`${apiBaseUrl}/phrases/user/${encodeURIComponent(userId)}`);
  if (!response.ok) {
    throw new Error(`Failed to load phrases (${response.status})`);
  }

  const payload = (await response.json()) as Array<{
    phrase: string;
    translation?: string;
    category?: string;
    frequency?: number;
  }>;

  return payload
    .filter((item) => typeof item.phrase === 'string' && item.phrase.trim().length > 0)
    .slice(0, 10)
    .map((item) => ({
      phrase: item.phrase,
      translation: item.translation ?? null,
      category: item.category ?? null,
      frequency: item.frequency ?? null,
    }));
}

async function loadStyleProfile(userId: string): Promise<StyleProfileContext | null> {
  const response = await fetch(`${apiBaseUrl}/style/${encodeURIComponent(userId)}`);
  if (!response.ok) {
    if (response.status === 404) {
      return null;
    }

    throw new Error(`Failed to load style profile (${response.status})`);
  }

  return response.json() as Promise<StyleProfileContext>;
}

export function OrchestrateChatPanel() {
  const { userId } = useAppStore();
  const { segments, currentSegment } = useTranscriptionStore();
  const [messages, setMessages] = useState<ChatMessage[]>([
    createMessage(
      'system',
      'Ask for a short reply you can say next, or a one-sentence meeting summary.',
    ),
  ]);
  const [draft, setDraft] = useState('');
  const [threadId, setThreadId] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'sending' | 'error' | 'missing'>('loading');
  const [statusMessage, setStatusMessage] = useState('Preparing the ADK chat bridge...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.electronAPI?.sendOrchestrateChat) {
      setStatus('missing');
      setStatusMessage('The desktop shell does not expose the Orchestrate ADK chat bridge.');
      return;
    }

    setStatus('ready');
    setStatusMessage('Ready to chat through watsonx Orchestrate ADK.');
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, status]);

  const canSend = useMemo(() => {
    return status === 'ready' || status === 'error';
  }, [status]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !window.electronAPI?.sendOrchestrateChat) {
      return;
    }

    const userMessage = createMessage('user', trimmed);
    setMessages((current) => [...current, userMessage]);
    setDraft('');
    setStatus('sending');
    setErrorMessage(null);
    setStatusMessage('Waiting for the ADK agent with meeting context...');

    try {
      const transcriptContext = buildTranscriptContext(segments, currentSegment);
      const typicalPhrases = userId
        ? await loadTypicalPhrases(userId).catch((loadError) => {
            console.warn('Unable to load frequent phrases for Orchestrate context:', loadError);
            return [];
          })
        : [];
      const styleProfile = userId
        ? await loadStyleProfile(userId).catch((loadError) => {
            console.warn('Unable to load style profile for Orchestrate context:', loadError);
            return null;
          })
        : null;
      const response = await window.electronAPI.sendOrchestrateChat({
        message: trimmed,
        threadId,
        context: {
          transcript: transcriptContext.transcript,
          recentTranscript: transcriptContext.recentTranscript,
          typicalPhrases,
          styleProfile,
        },
      });

      if (!response.ok) {
        throw new Error(response.error || 'Orchestrate returned an empty response.');
      }

      if (response.threadId) {
        setThreadId(response.threadId);
      }

      setMessages((current) => [
        ...current,
        createMessage('assistant', response.reply || 'No response returned.'),
      ]);
      setStatus('ready');
      setStatusMessage(
        response.threadId
          ? `Thread ${response.threadId} is active. Context bundle included: ${transcriptContext.recentTranscript ? 'transcript + recent transcript' : 'phrases only'}.`
          : 'Ready to chat through watsonx Orchestrate ADK.',
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus('error');
      setErrorMessage(message);
      setStatusMessage('The ADK bridge reported an error.');
      setMessages((current) => [
        ...current,
        createMessage('assistant', `Orchestrate error: ${message}`),
      ]);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendMessage(draft);
  };

  const handleKeyDown = async (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      await sendMessage(draft);
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-800">
      <div className="bg-gray-900 px-6 py-4 border-b border-gray-700">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Orchestrate Chat</h2>
            <p className="text-sm text-gray-400">Meeting copilot</p>
          </div>
        <div className={`text-xs uppercase tracking-[0.18em] px-2.5 py-1 rounded-full border ${
          status === 'ready'
            ? 'border-green-500/40 text-green-300 bg-green-500/10'
              : status === 'sending'
                ? 'border-sky-500/40 text-sky-300 bg-sky-500/10'
                : status === 'error'
                  ? 'border-red-500/40 text-red-300 bg-red-500/10'
                  : 'border-gray-600 text-gray-300 bg-gray-700/30'
          }`}>
            {status}
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          {statusMessage}
        </p>
        {errorMessage && (
          <p className="mt-2 text-xs text-red-300">
            {errorMessage}
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gradient-to-b from-gray-900 to-gray-800">
        {messages.map((message) => {
          const isAssistant = message.role === 'assistant';
          const isSystem = message.role === 'system';

          return (
            <div
              key={message.id}
              className={`flex ${isAssistant || isSystem ? 'justify-start' : 'justify-end'}`}
            >
              <div
                className={`
                  max-w-[88%] rounded-2xl px-4 py-3 shadow-lg border
                  ${isAssistant
                    ? 'bg-sky-500/10 border-sky-500/20 text-sky-50'
                    : isSystem
                      ? 'bg-gray-700/60 border-gray-600 text-gray-200'
                      : 'bg-purple-500/15 border-purple-500/25 text-purple-50'}
                `}
              >
                <div className="flex items-center justify-between gap-3 mb-1">
                  <span className="text-[11px] uppercase tracking-[0.18em] opacity-70">
                    {message.role}
                  </span>
                  <span className="text-[11px] opacity-50">
                    {new Date(message.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              </div>
            </div>
          );
        })}

        {status === 'sending' && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sky-100 text-sm">
              Thinking with ADK...
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="border-t border-gray-700 bg-gray-900 px-4 py-4">
        <div className="flex flex-wrap gap-2 mb-3">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void sendMessage(prompt)}
              className="text-xs px-3 py-1.5 rounded-full bg-gray-800 text-gray-300 border border-gray-700 hover:border-sky-500 hover:text-sky-200 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={3}
            placeholder="Ask the Orchestrate agent..."
            className="w-full resize-none rounded-2xl border border-gray-700 bg-gray-800 px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-gray-500">
              Enter to send. Shift+Enter for a new line.
            </p>
            <button
              type="submit"
              disabled={!draft.trim() || !canSend}
              className="rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-gray-700 disabled:text-gray-400"
            >
              {status === 'sending' ? 'Sending...' : 'Send'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Made with Bob
