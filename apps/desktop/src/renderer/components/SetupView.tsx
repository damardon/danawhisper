import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../stores/appStore';

type TrainingState = 'welcome' | 'recording' | 'saving' | 'complete' | 'error';

interface VoiceTrainingStatus {
  state: TrainingState;
  userId?: string;
  voiceProfileId?: string;
  audioChunkCount?: number;
  durationSeconds?: number;
  progress?: number;
  device?: string | null;
  message?: string;
  error?: string;
}

const TARGET_SECONDS = Number(import.meta.env.VITE_VOICE_TRAINING_TARGET_SECONDS || 30);

const formatDuration = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

// Componentes internos para mejor organización
const Header = ({ targetSeconds }: { targetSeconds: number }) => (
  <div className="mb-8 flex items-center justify-between gap-4">
    <div>
      <p className="text-[11px] uppercase tracking-[0.28em] text-purple-300">Dana Whisper</p>
      <h1 className="mt-2 text-4xl font-semibold text-white">Configuración de voz</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-300">
        Graba una muestra de tu voz para que el asistente pueda sintetizar respuestas personalizadas.
      </p>
    </div>
    <div className="rounded-2xl border border-purple-500/20 bg-purple-500/10 px-4 py-3 text-right">
      <p className="text-[11px] uppercase tracking-[0.2em] text-purple-200">Objetivo</p>
      <p className="mt-1 text-2xl font-semibold text-white">{formatDuration(targetSeconds)}</p>
    </div>
  </div>
);

const WelcomeStep = ({ onStart, isStarting }: { onStart: () => void; isStarting: boolean }) => (
  <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
    <div className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
      <h2 className="text-xl font-semibold text-white">¿Qué hace esta configuración?</h2>
      <ul className="mt-4 space-y-3 text-sm text-gray-300">
        <li className="flex items-start gap-3">
          <span className="mt-0.5 text-green-400">✓</span>
          Crea un perfil de voz real en la base de datos local
        </li>
        <li className="flex items-start gap-3">
          <span className="mt-0.5 text-green-400">✓</span>
          Graba y almacena muestras de micrófono como archivos WAV
        </li>
        <li className="flex items-start gap-3">
          <span className="mt-0.5 text-green-400">✓</span>
          Usa el perfil guardado para sintetizar audio de sugerencias
        </li>
      </ul>
      <p className="mt-5 text-xs leading-5 text-gray-400">
        Puedes finalizar después de la primera muestra. El perfil sigue aprendiendo con más grabaciones.
      </p>
    </div>

    <div className="rounded-2xl border border-gray-800 bg-gradient-to-b from-gray-950 to-gray-900 p-6">
      <div className="text-center">
        <div className="mb-4 text-6xl">🎙️</div>
        <h3 className="text-lg font-semibold text-white">¿Listo para comenzar?</h3>
        <p className="mt-2 text-sm text-gray-400">
          Usa tu voz normal de reunión. La app capturará una muestra y creará tu perfil.
        </p>
      </div>
      <button
        onClick={onStart}
        disabled={isStarting}
        className="mt-6 w-full rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-5 py-4 text-base font-semibold text-white transition-all hover:from-purple-400 hover:to-pink-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isStarting ? 'Iniciando...' : 'Iniciar entrenamiento de voz'}
      </button>
    </div>
  </div>
);

const RecordingStep = ({
  training,
  progress,
  userId,
  onStop,
  isStopping,
  isSaving,
  hasProfile,
}: {
  training: VoiceTrainingStatus;
  progress: number;
  userId: string | null;
  onStop: () => void;
  isStopping: boolean;
  isSaving: boolean;
  hasProfile: boolean;
}) => (
  <div className="space-y-6">
    <div className="rounded-2xl border border-gray-800 bg-gray-950/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white">
            {isSaving ? 'Guardando muestra...' : 'Grabando tu voz...'}
          </h2>
          <p className="mt-2 text-sm text-gray-400">
            {training.message || 'Habla naturalmente mientras la app graba tu muestra de voz.'}
          </p>
        </div>
        {userId && (
          <div className="rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-sm">
            <div className="text-gray-400">Usuario</div>
            <div className="mt-1 font-mono text-xs text-purple-300">{userId}</div>
          </div>
        )}
      </div>

      <div className="mt-6 h-4 overflow-hidden rounded-full bg-gray-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-orange-400 transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-800 bg-gray-900 px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-gray-500">Progreso</p>
          <p className="mt-1 text-lg font-semibold text-white">{Math.round(progress)}%</p>
        </div>
        <div className="rounded-xl border border-gray-800 bg-gray-900 px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-gray-500">Grabado</p>
          <p className="mt-1 text-lg font-semibold text-white">{formatDuration(training.durationSeconds || 0)}</p>
        </div>
        <div className="rounded-xl border border-gray-800 bg-gray-900 px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-gray-500">Fragmentos</p>
          <p className="mt-1 text-lg font-semibold text-white">{training.audioChunkCount ?? 0}</p>
        </div>
      </div>

      {training.device && (
        <p className="mt-4 text-xs text-gray-500">
          Micrófono: <span className="text-gray-300">{training.device}</span>
        </p>
      )}
    </div>

    <div className="flex flex-wrap gap-3">
      <button
        onClick={onStop}
        disabled={isStopping || isSaving}
        className="rounded-xl bg-green-500 px-5 py-3 font-semibold text-white transition-colors hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isStopping ? 'Guardando...' : 'Detener y guardar'}
      </button>
      {hasProfile && (
        <button
          onClick={onStop}
          disabled={isStopping}
          className="rounded-xl border border-gray-700 bg-gray-800 px-5 py-3 font-semibold text-gray-200 transition-colors hover:border-gray-500 hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Guardar y continuar
        </button>
      )}
    </div>
  </div>
);

const CompleteStep = ({ voiceProfileId, onContinue }: { voiceProfileId: string | null; onContinue: () => void }) => (
  <div className="space-y-6 text-center">
    <div className="text-6xl">✅</div>
    <h2 className="text-3xl font-semibold text-white">Perfil de voz listo</h2>
    <p className="mx-auto max-w-2xl text-sm leading-6 text-gray-300">
      Tu perfil ha sido creado y la primera muestra fue guardada. Puedes seguir grabando después para mejorar el perfil, pero la app ya está lista para usar.
    </p>
    {voiceProfileId && (
      <div className="rounded-2xl border border-green-500/20 bg-green-500/10 px-4 py-3 text-left text-sm text-green-100">
        <p>ID del perfil: <span className="font-mono text-xs">{voiceProfileId}</span></p>
      </div>
    )}
    <button
      onClick={onContinue}
      className="rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-3 font-semibold text-white transition-all hover:from-purple-400 hover:to-pink-400"
    >
      Continuar a la sala de reunión
    </button>
  </div>
);

const ErrorStep = ({ error, onRetry }: { error?: string; onRetry: () => void }) => (
  <div className="space-y-6 text-center">
    <div className="text-6xl">⚠️</div>
    <h2 className="text-3xl font-semibold text-white">Error en el entrenamiento</h2>
    <p className="mx-auto max-w-2xl text-sm leading-6 text-gray-300">
      {error || 'Algo impidió que se creara el perfil de voz.'}
    </p>
    <button
      onClick={onRetry}
      className="rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-3 font-semibold text-white transition-all hover:from-purple-400 hover:to-pink-400"
    >
      Intentar de nuevo
    </button>
  </div>
);

export function SetupView() {
  const { setSetupComplete, setUserId, setVoiceProfileId } = useAppStore();
  const [step, setStep] = useState<TrainingState>('welcome');
  const [training, setTraining] = useState<VoiceTrainingStatus>({
    state: 'welcome',
    progress: 0,
    durationSeconds: 0,
    audioChunkCount: 0,
    message: 'Grabaremos una muestra de tu voz y crearemos un perfil real.',
  });
  const [userId, setLocalUserId] = useState<string | null>(null);
  const [voiceProfileId, setLocalVoiceProfileId] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);

  useEffect(() => {
    const existingUserId = localStorage.getItem('dana_user_id');
    const existingVoiceProfileId = localStorage.getItem('dana_voice_profile_id');
    if (existingUserId) setLocalUserId(existingUserId);
    if (existingVoiceProfileId) setLocalVoiceProfileId(existingVoiceProfileId);
  }, []);

  useEffect(() => {
    if (!window.electronAPI?.onVoiceTrainingStatus) return;

    const cleanup = window.electronAPI.onVoiceTrainingStatus((status) => {
      setTraining((current) => ({
        ...current,
        ...status,
        state: status.state as TrainingState,
        progress: status.progress ?? current.progress,
        durationSeconds: status.durationSeconds ?? current.durationSeconds,
        audioChunkCount: status.audioChunkCount ?? current.audioChunkCount,
        message: status.message ?? current.message,
      }));

      if (status.userId) setLocalUserId(status.userId);
      if (status.voiceProfileId) setLocalVoiceProfileId(status.voiceProfileId);
      if (status.state) setStep(status.state as TrainingState);
    });

    return cleanup;
  }, []);

  useEffect(() => {
    return () => {
      void window.electronAPI?.cancelVoiceTraining?.().catch((error) => {
        console.warn('Failed to cancel voice training on unmount:', error);
      });
    };
  }, []);

  const progress = useMemo(() => {
    if (training.progress !== undefined) {
      return Math.max(0, Math.min(100, training.progress));
    }
    if (!training.durationSeconds) return 0;
    return Math.max(0, Math.min(100, Math.round((training.durationSeconds / TARGET_SECONDS) * 100)));
  }, [training.durationSeconds, training.progress]);

  const ensureUserIdentity = () => {
    const id = userId || crypto.randomUUID();
    if (!userId) {
      setLocalUserId(id);
      localStorage.setItem('dana_user_id', id);
      setUserId(id);
    }
    return id;
  };

  const completeSetup = (profileId: string) => {
    localStorage.setItem('dana_voice_profile_id', profileId);
    setVoiceProfileId(profileId);
    setSetupComplete(true);
    setStep('complete');
  };

  const handleStartTraining = async () => {
    if (!window.electronAPI?.startVoiceTraining) {
      setTraining({
        state: 'error',
        progress: 0,
        durationSeconds: 0,
        audioChunkCount: 0,
        message: 'El puente de entrenamiento de voz no está disponible.',
      });
      setStep('error');
      return;
    }

    setIsStarting(true);
    try {
      const identity = ensureUserIdentity();
      const response = await window.electronAPI.startVoiceTraining({
        userId: identity,
        name: 'Dana Whisper Voice',
        language: 'en-US',
        gender: 'female',
      });

      if (!response.ok) {
        throw new Error(response.error || 'Failed to start voice training.');
      }

      if (response.voiceProfileId) setLocalVoiceProfileId(response.voiceProfileId);
      if (response.status) {
        const responseStatus = response.status;
        setTraining((current) => ({
          ...current,
          ...responseStatus,
          state: responseStatus.state as TrainingState,
        }));
      }
      setStep('recording');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setTraining({
        state: 'error',
        progress: 0,
        durationSeconds: 0,
        audioChunkCount: 0,
        message,
        error: message,
      });
      setStep('error');
    } finally {
      setIsStarting(false);
    }
  };

  const handleStopTraining = async () => {
    if (!window.electronAPI?.stopVoiceTraining) return;

    setIsStopping(true);
    setStep('saving');
    try {
      const response = await window.electronAPI.stopVoiceTraining();
      if (!response.ok) {
        throw new Error(response.error || 'Failed to stop voice training.');
      }
      if (response.voiceProfileId) {
        completeSetup(response.voiceProfileId);
      } else if (voiceProfileId) {
        completeSetup(voiceProfileId);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setTraining((current) => ({
        ...current,
        state: 'error',
        error: message,
        message,
      }));
      setStep('error');
    } finally {
      setIsStopping(false);
    }
  };

  const handleRetry = () => {
    setTraining({
      state: 'welcome',
      progress: 0,
      durationSeconds: 0,
      audioChunkCount: 0,
      message: 'Intenta de nuevo cuando estés listo.',
    });
    setStep('welcome');
  };

  return (
    <div className="flex h-full items-center justify-center bg-gradient-to-br from-gray-900 via-purple-950 to-gray-900">
      <div className="mx-8 w-full max-w-3xl rounded-3xl border border-white/10 bg-gray-900/90 p-8 shadow-2xl shadow-black/30 backdrop-blur">
        <Header targetSeconds={TARGET_SECONDS} />

        {step === 'welcome' && <WelcomeStep onStart={handleStartTraining} isStarting={isStarting} />}

        {(step === 'recording' || step === 'saving') && (
          <RecordingStep
            training={training}
            progress={progress}
            userId={userId}
            onStop={handleStopTraining}
            isStopping={isStopping}
            isSaving={step === 'saving'}
            hasProfile={!!voiceProfileId}
          />
        )}

        {step === 'complete' && (
          <CompleteStep
            voiceProfileId={voiceProfileId}
            onContinue={() => voiceProfileId && completeSetup(voiceProfileId)}
          />
        )}

        {step === 'error' && <ErrorStep error={training.error} onRetry={handleRetry} />}
      </div>
    </div>
  );
}

// Made with Bob
