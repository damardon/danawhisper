import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
// @ts-ignore - Install with: npm install http-proxy-middleware
import { createProxyMiddleware } from 'http-proxy-middleware';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envLocalPath = path.resolve(__dirname, '../../../.env.local');
const envPath = existsSync(envLocalPath) ? envLocalPath : path.resolve(__dirname, '../../../.env');

dotenv.config({ path: envPath });

const app = express();
const PORT = process.env.API_GATEWAY_PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'api-gateway' });
});

// Service endpoints
const CONTEXT_SERVICE = process.env.CONTEXT_SERVICE_URL || 'http://localhost:3001';
const PHRASES_SERVICE = process.env.PHRASES_SERVICE_URL || 'http://localhost:3002';
const TRANSCRIPTION_SERVICE = process.env.TRANSCRIPTION_SERVICE_URL || 'http://localhost:3003';
const VOICE_SERVICE = process.env.VOICE_SERVICE_URL || 'http://localhost:3004';
const SUGGESTION_SERVICE = process.env.SUGGESTION_SERVICE_URL || 'http://localhost:3005';
const STYLE_LEARNING_SERVICE = process.env.STYLE_LEARNING_SERVICE_URL || 'http://localhost:3006';
const TRANSLATION_SERVICE = process.env.TRANSLATION_SERVICE_URL || 'http://localhost:3007';

// Proxy middleware configuration
const proxyOptions = {
  changeOrigin: true,
  logLevel: 'debug' as const,
  onError: (err: Error, _req: express.Request, res: express.Response) => {
    console.error('Proxy error:', err);
    res.status(502).json({ error: 'Bad Gateway', details: err.message });
  },
};

// Route proxies
app.use('/api/context', createProxyMiddleware({
  target: CONTEXT_SERVICE,
  ...proxyOptions,
  pathRewrite: { '^/api/context': '/context' },
}));

app.use('/api/phrases', createProxyMiddleware({
  target: PHRASES_SERVICE,
  ...proxyOptions,
  pathRewrite: { '^/api/phrases': '/phrases' },
}));

app.use('/api/transcription', createProxyMiddleware({
  target: TRANSCRIPTION_SERVICE,
  ...proxyOptions,
  pathRewrite: { '^/api/transcription': '' },
}));

app.use('/api/voice', createProxyMiddleware({
  target: VOICE_SERVICE,
  ...proxyOptions,
  pathRewrite: { '^/api/voice': '/voice' },
}));

app.use('/api/style', createProxyMiddleware({
  target: STYLE_LEARNING_SERVICE,
  ...proxyOptions,
  pathRewrite: { '^/api/style': '/style' },
}));

app.use('/api/translation', createProxyMiddleware({
  target: TRANSLATION_SERVICE,
  ...proxyOptions,
  pathRewrite: { '^/api/translation': '/translation' },
}));

app.use('/api/suggestions', createProxyMiddleware({
  target: SUGGESTION_SERVICE,
  ...proxyOptions,
  pathRewrite: { '^/api/suggestions': '/suggestions' },
}));

// WebSocket proxy for transcription (Socket.IO)
// NOTE: http-proxy-middleware requires wiring the server "upgrade" event for WS.
const transcriptionWsProxy = createProxyMiddleware({
  target: TRANSCRIPTION_SERVICE,
  ws: true,
  changeOrigin: true,
  logLevel: 'debug' as const,
});
app.use('/socket.io', transcriptionWsProxy);

// Error handling
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

const server = createServer(app);

server.on('upgrade', (req, socket, head) => {
  // The http-proxy-middleware types don't always expose `.upgrade`,
  // but the middleware instance supports it when `ws: true`.
  const upgrade = (transcriptionWsProxy as any)?.upgrade;
  if (typeof upgrade === 'function') {
    upgrade(req, socket, head);
  }
});

server.listen(PORT, () => {
  console.log(`API Gateway listening on port ${PORT}`);
  console.log('Service endpoints:');
  console.log(`  Context: ${CONTEXT_SERVICE}`);
  console.log(`  Phrases: ${PHRASES_SERVICE}`);
  console.log(`  Transcription: ${TRANSCRIPTION_SERVICE}`);
  console.log(`  Voice: ${VOICE_SERVICE}`);
  console.log(`  Style: ${STYLE_LEARNING_SERVICE}`);
  console.log(`  Translation: ${TRANSLATION_SERVICE}`);
  console.log(`  Suggestion: ${SUGGESTION_SERVICE}`);
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`API Gateway port ${PORT} is already in use.`);
    console.error('Set API_GATEWAY_PORT to another free port, or stop the process using that port.');
  } else {
    console.error('API Gateway server error:', error);
  }
  process.exit(1);
});

// Made with Bob
