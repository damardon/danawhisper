import { app, BrowserWindow, ipcMain } from 'electron';
import { ChildProcess, spawn } from 'child_process';
import dotenv from 'dotenv';
import { join, dirname, resolve } from 'path';
import { existsSync, writeFileSync } from 'fs';
import { mkdir, writeFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { SuggestionRequestSchema } from '@dana-whisper/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// NOTE: Audio capture now uses Web Audio API in the renderer process
// Sox and node-record-lpcm16 are no longer needed
const envLocalPath = resolve(__dirname, '../../../../.env.local');
const envPath = existsSync(envLocalPath) ? envLocalPath : resolve(__dirname, '../../../../.env');

dotenv.config({ path: envPath });

// Make renderer/main crashes actionable (instead of "Electron crashed" with no clue).
process.on('unhandledRejection', (reason) => {
  console.error('[main] unhandledRejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[main] uncaughtException:', error);
});

let mainWindow: BrowserWindow | null = null;
const apiBaseUrl = (process.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');
const voiceServiceBaseUrl = (process.env.VOICE_SERVICE_URL || 'http://localhost:3004').replace(/\/$/, '');
const hasSingleInstanceLock = app.requestSingleInstanceLock();

// WASAPI Loopback process for system audio capture
let wasapiProcess: ChildProcess | null = null;
let wasapiBuffer: Buffer[] = [];
let wasapiInterval: NodeJS.Timeout | null = null;

// DEBUG: Variables para guardar audio de WASAPI
let debugBuffer: Buffer[] = [];
let debugDuration = 0;
const MAX_DEBUG_DURATION = 5000; // 5 segundos
const DEBUG_OUTPUT_PATH = resolve(__dirname, '../../../../wasapi_debug.raw');
let activeVoiceTraining: {
  userId: string;
  voiceProfileId: string;
  name: string;
  language?: string;
  gender?: 'male' | 'female' | 'neutral';
  chunks: Buffer[];
  bytesCaptured: number;
  startedAt: number;
  audioChunkCount: number;
  device: string | null;
} | null = null;

const voiceAudioStoragePath = resolve(__dirname, '../../../../databases/voice-profile/audio');
const voiceTrainingTargetSeconds = Number(process.env.VOICE_TRAINING_TARGET_SECONDS || 30);

function getAudioDevice() {
  return process.env.WATSONX_AUDIO_DEVICE || process.env.AUDIODEV || null;
}

function sendAudioStatus(payload: Record<string, unknown>) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send('audio:status', payload);
}

function buildWavBuffer(pcmBuffer: Buffer, sampleRate = 16000, channels = 1, bitsPerSample = 16) {
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = channels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = pcmBuffer.length;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  pcmBuffer.copy(buffer, 44);

  return buffer;
}

async function getVoiceProfileByUserId(userId: string) {
  const response = await fetch(`${voiceServiceBaseUrl}/voice/profiles/${encodeURIComponent(userId)}`);

  if (!response.ok) {
    if (response.status === 404) {
      return null;
    }

    const details = await response.text();
    throw new Error(`Voice service lookup failed (${response.status}): ${details}`);
  }

  return response.json() as Promise<{
    id: string;
    userId: string;
    name: string;
    language?: string;
    gender?: 'male' | 'female' | 'neutral' | null;
    trainingStatus: 'pending' | 'training' | 'completed' | 'failed';
    trainingProgress: number;
    audioSamplesCount: number;
    totalDuration: number;
  }>;
}

async function ensureVoiceProfile(request: {
  userId: string;
  name: string;
  language?: string;
  gender?: 'male' | 'female' | 'neutral';
}) {
  const existingProfile = await getVoiceProfileByUserId(request.userId);
  if (existingProfile) {
    return existingProfile;
  }

  const response = await fetch(`${voiceServiceBaseUrl}/voice/profiles`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Voice profile creation failed (${response.status}): ${details}`);
  }

  return response.json() as Promise<{
    id: string;
    userId: string;
    name: string;
    language?: string;
    gender?: 'male' | 'female' | 'neutral' | null;
    trainingStatus: 'pending' | 'training' | 'completed' | 'failed';
    trainingProgress: number;
    audioSamplesCount: number;
    totalDuration: number;
  }>;
}

async function uploadVoiceTrainingSample(data: {
  voiceProfileId: string;
  pcmBuffer: Buffer;
  durationSeconds: number;
}) {
  await mkdir(voiceAudioStoragePath, { recursive: true });

  const wavBuffer = buildWavBuffer(data.pcmBuffer);
  const fileName = `${data.voiceProfileId}-${Date.now()}.wav`;
  const filePath = resolve(voiceAudioStoragePath, fileName);

  await writeFile(filePath, wavBuffer);

  const response = await fetch(`${voiceServiceBaseUrl}/voice/samples`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      voiceProfileId: data.voiceProfileId,
      fileName,
      filePath,
      duration: data.durationSeconds,
      fileSize: wavBuffer.length,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Voice sample upload failed (${response.status}): ${details}`);
  }

  return response.json() as Promise<{
    id: string;
    voiceProfileId: string;
    fileName: string;
    filePath: string;
    duration: number;
    fileSize: number;
  }>;
}

function emitVoiceTrainingStatus(payload: Record<string, unknown>) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send('voice-training:status', payload);
}

function stopVoiceTrainingRecorder() {
  if (!activeVoiceTraining) {
    return null;
  }

  // Voice training recorder functionality disabled (sox removed)
  // TODO: Implement voice training with Web Audio API
  console.log('[Main Process] Voice training needs Web Audio API implementation');

  const session = activeVoiceTraining;
  activeVoiceTraining = null;
  return session;
}

interface OrchestrateChatRequest {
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

interface OrchestrateChatResponse {
  ok: boolean;
  reply?: string;
  threadId?: string;
  runId?: string;
  status?: string;
  error?: string;
}

function getOrchestrateHelperPath() {
  const candidatePaths = [
    resolve(process.cwd(), 'scripts/orchestrate-chat-adk.py'),
    resolve(app.getAppPath(), 'scripts/orchestrate-chat-adk.py'),
    resolve(__dirname, '../../../../scripts/orchestrate-chat-adk.py'),
  ];

  const helperPath = candidatePaths.find((candidatePath) => existsSync(candidatePath));
  if (!helperPath) {
    throw new Error(`Orchestrate helper script not found. Looked in: ${candidatePaths.join(', ')}`);
  }

  return helperPath;
}

function invokeOrchestrateChat(request: OrchestrateChatRequest) {
  const pythonExecutable = process.env.WATSONX_ORCHESTRATE_ADK_PYTHON || 'python3';
  const helperPath = getOrchestrateHelperPath();

  return new Promise<OrchestrateChatResponse>((resolvePromise, rejectPromise) => {
    const child = spawn(pythonExecutable, [helperPath], {
      env: {
        ...process.env,
        PYTHONUNBUFFERED: '1',
        // Avoid Windows default "charmap" stdout encoding crashes when content contains unicode
        // (e.g. U+2011 non-breaking hyphen).
        PYTHONIOENCODING: process.env.PYTHONIOENCODING || 'utf-8',
        PYTHONUTF8: process.env.PYTHONUTF8 || '1',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      rejectPromise(error);
    });

    child.on('close', (code) => {
      const trimmedStdout = stdout.trim();
      if (!trimmedStdout) {
        rejectPromise(new Error(stderr.trim() || `Orchestrate helper exited with code ${code ?? 'unknown'} and no output.`));
        return;
      }

      try {
        const parsed = JSON.parse(trimmedStdout) as OrchestrateChatResponse;
        if (!parsed.ok) {
          rejectPromise(new Error(parsed.error || stderr.trim() || 'Orchestrate chat failed'));
          return;
        }
        resolvePromise(parsed);
      } catch (error) {
        rejectPromise(new Error(`Failed to parse Orchestrate helper response: ${error instanceof Error ? error.message : String(error)}\n${stderr.trim() || trimmedStdout}`));
      }
    });

    child.stdin.write(JSON.stringify(request));
    child.stdin.end();
  });
}

function stopWasapiCapture() {
  if (wasapiInterval) {
    clearInterval(wasapiInterval);
    wasapiInterval = null;
  }
  
  if (wasapiProcess) {
    wasapiProcess.kill();
    wasapiProcess = null;
    console.log('[Main] WASAPI loopback stopped');
  }
  
  wasapiBuffer = [];
  
  // Reset debug variables
  debugBuffer = [];
  debugDuration = 0;
}

function startWasapiCapture() {
  if (wasapiProcess) {
    console.log('[Main] WASAPI already running');
    return;
  }

  // Try multiple possible paths (Debug/Release, different .NET versions)
  const possiblePaths = [
    resolve(__dirname, '../../../../tools/wasapi-loopback/bin/Debug/net8.0-windows/win-x64/LoopbackCapture.exe'),
    resolve(__dirname, '../../../../tools/wasapi-loopback/bin/Release/net8.0-windows/win-x64/LoopbackCapture.exe'),
    resolve(__dirname, '../../../../tools/wasapi-loopback/bin/Debug/net8.0/LoopbackCapture.exe'),
    resolve(__dirname, '../../../../tools/wasapi-loopback/bin/Release/net8.0/LoopbackCapture.exe'),
  ];

  const wasapiPath = possiblePaths.find(p => existsSync(p));
  
  if (!wasapiPath) {
    const errorMsg = `WASAPI executable not found. Tried:\n${possiblePaths.join('\n')}\n\nRun: dotnet build tools/wasapi-loopback`;
    console.error('[Main]', errorMsg);
    sendAudioStatus({ state: 'error', error: 'WASAPI not compiled. Run: dotnet build tools/wasapi-loopback' });
    return;
  }

  console.log('[Main] Starting WASAPI from:', wasapiPath);

  wasapiProcess = spawn(wasapiPath, [], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  // Buffer incoming audio data
  wasapiProcess.stdout?.on('data', (chunk: Buffer) => {
    wasapiBuffer.push(chunk);
    
    // DEBUG: Guardar primeros 5 segundos de audio
    if (debugDuration < MAX_DEBUG_DURATION) {
      debugBuffer.push(chunk);
      debugDuration += 100; // cada chunk es ~100ms
      
      if (debugDuration >= MAX_DEBUG_DURATION) {
        try {
          const combined = Buffer.concat(debugBuffer);
          writeFileSync(DEBUG_OUTPUT_PATH, combined);
          console.log(`[DEBUG] ✅ Saved ${debugDuration}ms (${combined.length} bytes) of WASAPI audio to: ${DEBUG_OUTPUT_PATH}`);
          console.log(`[DEBUG] Audio format: PCM16, 16kHz, mono, ${combined.length} bytes = ${(combined.length / 2 / 16000).toFixed(2)}s`);
          
          // Verificar que el tamaño sea múltiplo de 2 (PCM16)
          if (combined.length % 2 !== 0) {
            console.warn(`[DEBUG] ⚠️ WARNING: Audio size ${combined.length} is not a multiple of 2 (PCM16 should be)`);
          }
          
          // Limpiar buffer de debug
          debugBuffer = [];
        } catch (error) {
          console.error('[DEBUG] ❌ Failed to save debug audio:', error);
        }
      }
    }
  });

  // Send buffered audio at controlled rate (100ms intervals)
  wasapiInterval = setInterval(() => {
    if (wasapiBuffer.length === 0) return;
    
    const combined = Buffer.concat(wasapiBuffer);
    wasapiBuffer = [];
    
    // Limit to 3200 bytes per interval (100ms of 16kHz mono PCM16)
    const maxChunkSize = 3200;
    const chunk = combined.slice(0, Math.min(maxChunkSize, combined.length));
    
    if (chunk.length > 0 && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('audio:data', chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength));
    }
  }, 100);

  wasapiProcess.stderr?.on('data', (chunk: Buffer) => {
    const msg = chunk.toString();
    console.error('[Main] WASAPI stderr:', msg);
    if (msg.includes('Error') || msg.includes('Exception')) {
      sendAudioStatus({ state: 'error', error: `WASAPI error: ${msg}` });
    }
  });

  wasapiProcess.on('error', (error) => {
    console.error('[Main] WASAPI process error:', error);
    sendAudioStatus({ state: 'error', error: `WASAPI failed: ${error.message}` });
    wasapiProcess = null;
  });

  wasapiProcess.on('exit', (code) => {
    console.log('[Main] WASAPI process exited with code:', code);
    if (code !== 0 && code !== null) {
      sendAudioStatus({ state: 'error', error: `WASAPI exited with code ${code}` });
    }
    wasapiProcess = null;
  });

  console.log('[Main] WASAPI loopback started successfully');
  sendAudioStatus({ state: 'recording', device: 'System Audio (WASAPI Loopback)' });
}

ipcMain.handle('wasapi:start', async () => {
  startWasapiCapture();
  return { ok: true };
});

ipcMain.handle('wasapi:stop', async () => {
  stopWasapiCapture();
  return { ok: true };
});

if (!hasSingleInstanceLock) {
  app.quit();
}

ipcMain.handle('suggestions:request', async (_event, request) => {
  const parsed = SuggestionRequestSchema.safeParse(request);

  if (!parsed.success) {
    throw new Error(`Invalid suggestion request: ${parsed.error.message}`);
  }

  const response = await fetch(`${apiBaseUrl}/suggestions/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(parsed.data),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Suggestion service error (${response.status}): ${details}`);
  }

  return response.json();
});


ipcMain.handle('voice-training:start', async (_event, request: {
  userId: string;
  name: string;
  language?: string;
  gender?: 'male' | 'female' | 'neutral';
}) => {
  if (!request?.userId || !request?.name?.trim()) {
    throw new Error('Voice training requires a valid userId and profile name.');
  }

  if (activeVoiceTraining) {
    return {
      ok: true,
      voiceProfileId: activeVoiceTraining.voiceProfileId,
      status: {
        state: 'recording',
        userId: activeVoiceTraining.userId,
        voiceProfileId: activeVoiceTraining.voiceProfileId,
        audioChunkCount: activeVoiceTraining.audioChunkCount,
        durationSeconds: Math.max(0, Math.round((Date.now() - activeVoiceTraining.startedAt) / 1000)),
        progress: Math.min(100, Math.round((Date.now() - activeVoiceTraining.startedAt) / 1000 / voiceTrainingTargetSeconds * 100)),
        device: activeVoiceTraining.device,
        message: 'Voice training is already running.',
      },
    };
  }

  const profile = await ensureVoiceProfile({
    userId: request.userId,
    name: request.name.trim(),
    language: request.language,
    gender: request.gender,
  });

  const device = getAudioDevice();
  
  // Voice training recorder disabled (sox removed)
  // TODO: Implement voice training with Web Audio API
  throw new Error('Voice training is temporarily disabled. Audio capture now uses Web Audio API. Voice training needs to be reimplemented.');

  /* Commented out until Web Audio API implementation
  const session = {
    userId: request.userId,
    voiceProfileId: profile.id,
    name: request.name.trim(),
    language: request.language,
    gender: request.gender,
    chunks: [] as Buffer[],
    bytesCaptured: 0,
    startedAt: Date.now(),
    audioChunkCount: 0,
    device,
  };

  activeVoiceTraining = session;
  */
  /* Voice training code commented out - needs Web Audio API implementation */
});

ipcMain.handle('voice-training:stop', async () => {
  if (!activeVoiceTraining) {
    return {
      ok: false,
      error: 'Voice training is not active.',
    };
  }

  const session = stopVoiceTrainingRecorder();
  if (!session) {
    return {
      ok: false,
      error: 'Voice training is not active.',
    };
  }

  const pcmBuffer = Buffer.concat(session.chunks);
  if (pcmBuffer.length === 0) {
    emitVoiceTrainingStatus({
      state: 'error',
      userId: session.userId,
      voiceProfileId: session.voiceProfileId,
      device: session.device,
      error: 'No voice audio was captured.',
    });
    return {
      ok: false,
      error: 'No voice audio was captured.',
    };
  }

  const durationSeconds = Math.max(1, Math.round(session.bytesCaptured / (16000 * 2)));
  emitVoiceTrainingStatus({
    state: 'saving',
    userId: session.userId,
    voiceProfileId: session.voiceProfileId,
    audioChunkCount: session.audioChunkCount,
    durationSeconds,
    progress: Math.min(100, Math.round((durationSeconds / voiceTrainingTargetSeconds) * 100)),
    device: session.device,
    message: 'Saving sample and updating the voice profile...',
  });

  try {
    const sample = await uploadVoiceTrainingSample({
      voiceProfileId: session.voiceProfileId,
      pcmBuffer,
      durationSeconds,
    });

    const profile = await getVoiceProfileByUserId(session.userId);
    const progress = profile?.trainingProgress ?? Math.min(100, Math.round((durationSeconds / voiceTrainingTargetSeconds) * 100));

    const status = {
      state: 'complete' as const,
      userId: session.userId,
      voiceProfileId: session.voiceProfileId,
      audioChunkCount: session.audioChunkCount,
      durationSeconds,
      progress,
      device: session.device,
      message: profile?.trainingStatus === 'completed'
        ? 'Voice profile is ready.'
        : 'Sample saved. Keep recording later to improve the profile.',
    };

    emitVoiceTrainingStatus(status);

    return {
      ok: true,
      voiceProfileId: session.voiceProfileId,
      status,
      sample,
      profile,
    };
  } catch (error) {
    console.error('Failed to finalize voice training:', error);
    emitVoiceTrainingStatus({
      state: 'error',
      userId: session.userId,
      voiceProfileId: session.voiceProfileId,
      device: session.device,
      error: error instanceof Error ? error.message : String(error),
    });
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
});

ipcMain.handle('voice-training:cancel', async () => {
  const session = stopVoiceTrainingRecorder();
  if (!session) {
    return { ok: true };
  }

  emitVoiceTrainingStatus({
    state: 'idle',
    userId: session.userId,
    voiceProfileId: session.voiceProfileId,
    device: session.device,
    message: 'Voice training cancelled.',
  });

  return { ok: true };
});

ipcMain.handle('orchestrate:chat-send', async (_event, request: OrchestrateChatRequest) => {
  if (!request?.message || !request.message.trim()) {
    throw new Error('Message cannot be empty');
  }

  return invokeOrchestrateChat({
    message: request.message.trim(),
    threadId: request.threadId?.trim() || null,
    context: request.context,
  });
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: 'Dana Whisper',
    show: false,
  });

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Load the app
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools({ mode: 'bottom' });
  } else {
    mainWindow.loadFile(join(__dirname, '../../index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[main] render-process-gone:', details);
  });

  mainWindow.webContents.on('unresponsive', () => {
    console.warn('[main] renderer unresponsive');
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error('[main] did-fail-load:', { errorCode, errorDescription, validatedURL });
  });
}

app.on('second-instance', () => {
  if (!mainWindow) {
    createWindow();
    return;
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }

  mainWindow.focus();
});

if (hasSingleInstanceLock) {
  app.whenReady().then(createWindow);

  app.on('before-quit', () => {
    stopVoiceTrainingRecorder();
    stopWasapiCapture();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
}

// Made with Bob
