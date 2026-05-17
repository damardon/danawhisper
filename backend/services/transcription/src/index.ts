import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envLocalPath = path.resolve(__dirname, '../../../../.env.local');
const envPath = existsSync(envLocalPath) ? envLocalPath : path.resolve(__dirname, '../../../../.env');
const styleLearningServiceUrl = (process.env.STYLE_LEARNING_SERVICE_URL || 'http://localhost:3006').replace(/\/$/, '');

dotenv.config({ path: envPath });

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

const PORT = process.env.TRANSCRIPTION_SERVICE_PORT || 3003;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'transcription' });
});

// WebSocket connection handling - Replicando patrón Python
io.on('connection', (socket) => {
  console.log('[AssemblyAI] Client connected:', socket.id);

  let assemblyWs: WebSocket | null = null;
  let isRecording = false;

  socket.on('start-transcription', async (config: { 
    language?: string; 
    model?: string; 
    userId?: string; 
    sessionId?: string; 
    sampleRate?: number 
  }) => {
    console.log('[AssemblyAI] Starting transcription for:', socket.id);

    try {
      const apiKey = process.env.ASSEMBLYAI_API_KEY;

      if (!apiKey) {
        console.error('[AssemblyAI] API key not configured');
        socket.emit('transcription-error', {
          error: 'AssemblyAI is not configured. Set ASSEMBLYAI_API_KEY in .env.',
        });
        return;
      }

      const sampleRate = config.sampleRate || 16000;
      
      // Construir URL exactamente como Python:
      // params = {"sample_rate": OUTPUT_SAMPLE_RATE, "speech_model": ASSEMBLYAI_MODEL, "format_turns": "true"}
      // ws_url = f"wss://streaming.assemblyai.com/v3/ws?{urlencode(params)}"
      const params = new URLSearchParams({
        sample_rate: sampleRate.toString(),
        speech_model: 'universal-streaming-english',
        format_turns: 'true'
      });
      
      const wsUrl = `wss://streaming.assemblyai.com/v3/ws?${params.toString()}`;
      
      console.log(`[AssemblyAI] Connecting to: ${wsUrl}`);
      console.log(`[AssemblyAI] Using API Key: ${apiKey.substring(0, 10)}...`);

      // Crear WebSocket con header de autorización (como Python)
      // header={"Authorization": ASSEMBLYAI_API_KEY}
      assemblyWs = new WebSocket(wsUrl, {
        headers: {
          'Authorization': apiKey
        }
      });

      // Handle WebSocket open (como Python: _on_ws_open)
      assemblyWs.on('open', () => {
        console.log('[AssemblyAI] ✅ WebSocket connected');
        isRecording = true;
        socket.emit('transcription-started', { status: 'ready' });
      });

      // Handle messages (como Python: _on_ws_message)
      assemblyWs.on('message', (data: WebSocket.Data) => {
        try {
          const message = JSON.parse(data.toString());
          const msgType = message.type;

          console.log(`[AssemblyAI] Message type: ${msgType}`);

          if (msgType === 'Begin') {
            // Sesión iniciada
            console.log(`[AssemblyAI] Session started: ${message.id || 'unknown'}`);
          }
          else if (msgType === 'Turn') {
            // Transcripción (como Python)
            const transcript = message.transcript?.trim() || '';
            const endOfTurn = message.end_of_turn || false;
            const speaker = message.speaker || '?';

            if (!transcript) {
              return;
            }

            if (endOfTurn && isRecording) {
              // Transcripción final
              const label = speaker !== '?' ? `Speaker ${speaker}` : 'Speaker';
              console.log(`[AssemblyAI] FINAL [${label}]: "${transcript}"`);

              socket.emit('transcription', {
                text: transcript,
                isFinal: true,
                confidence: message.confidence || 0,
                timestamp: Date.now(),
              });

              // Update style profile
              if (config.userId && transcript) {
                void fetch(`${styleLearningServiceUrl}/style/learn`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    userId: config.userId,
                    sessionId: config.sessionId,
                    source: 'transcription',
                    text: transcript,
                  }),
                }).catch((error) => {
                  console.warn('[AssemblyAI] Failed to update style profile:', error);
                });
              }
            }
            else if (!endOfTurn && isRecording) {
              // Transcripción parcial
              console.log(`[AssemblyAI] partial: "${transcript.substring(0, 50)}..."`);
              
              socket.emit('transcription', {
                text: transcript,
                isFinal: false,
                confidence: message.confidence || 0,
                timestamp: Date.now(),
              });
            }
          }
          else if (msgType === 'Termination') {
            console.log('[AssemblyAI] Session terminated');
          }
          else if (msgType === 'Error') {
            console.error('[AssemblyAI] Error from server:', message);
            socket.emit('transcription-error', { error: message.error || 'Unknown error' });
          }
        } catch (error: any) {
          console.error('[AssemblyAI] Error parsing message:', error.message);
        }
      });

      // Handle errors (como Python: _on_ws_error)
      assemblyWs.on('error', (error: Error) => {
        console.error('[AssemblyAI] ❌ WebSocket error:', error.message);
        socket.emit('transcription-error', { error: error.message });
        isRecording = false;
      });

      // Handle close (como Python: _on_ws_close)
      assemblyWs.on('close', (code: number, reason: Buffer) => {
        console.log(`[AssemblyAI] WebSocket closed: ${code} - ${reason.toString()}`);
        isRecording = false;
      });

    } catch (error: any) {
      console.error('[AssemblyAI] ❌ Failed to start:', error.message);
      socket.emit('transcription-error', {
        error: error.message || 'Failed to start transcription',
      });
    }
  });

  socket.on('audio-chunk', (audioData: Buffer | ArrayBuffer | Uint8Array) => {
    if (!assemblyWs || assemblyWs.readyState !== WebSocket.OPEN) {
      // Solo logear si hay WebSocket pero no está listo
      if (assemblyWs && assemblyWs.readyState !== WebSocket.OPEN) {
        console.warn(`[AssemblyAI] ⚠️ Cannot send audio: WebSocket state=${assemblyWs.readyState} (need OPEN=1)`);
      }
      return;
    }

    try {
      // Enviar audio binario directamente (como Python: ws.send(resampled, opcode=BINARY))
      let buffer: Buffer;
      if (Buffer.isBuffer(audioData)) {
        buffer = audioData;
      } else if (audioData instanceof ArrayBuffer) {
        buffer = Buffer.from(audioData);
      } else {
        buffer = Buffer.from(audioData);
      }
      
      console.log(`[AssemblyAI] 📤 Sending audio chunk: ${buffer.length} bytes`);
      assemblyWs.send(buffer);
    } catch (error: any) {
      console.error('[AssemblyAI] Error sending audio:', error.message);
    }
  });

  socket.on('stop-transcription', async () => {
    console.log('[AssemblyAI] Stopping transcription for:', socket.id);
    isRecording = false;
    
    if (assemblyWs && assemblyWs.readyState === WebSocket.OPEN) {
      try {
        // Enviar mensaje de terminación (como Python: ws.send(json.dumps({"type": "Terminate"})))
        assemblyWs.send(JSON.stringify({ type: 'Terminate' }));
        assemblyWs.close();
      } catch (error: any) {
        console.error('[AssemblyAI] Error closing WebSocket:', error.message);
      }
      assemblyWs = null;
    }
    
    socket.emit('transcription-stopped', { status: 'stopped' });
  });

  socket.on('disconnect', async (reason) => {
    console.log('[AssemblyAI] Client disconnected:', socket.id, 'reason:', reason);
    isRecording = false;
    
    if (assemblyWs && assemblyWs.readyState === WebSocket.OPEN) {
      try {
        assemblyWs.send(JSON.stringify({ type: 'Terminate' }));
        assemblyWs.close();
      } catch (error: any) {
        console.error('[AssemblyAI] Error closing on disconnect:', error.message);
      }
      assemblyWs = null;
    }
  });
});

// Error handling
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

httpServer.listen(PORT, () => {
  console.log(`✅ Transcription service listening on port ${PORT}`);
  console.log(`✅ WebSocket server ready with AssemblyAI (native WebSocket, v3 endpoint)`);
});

// Made with Bob
