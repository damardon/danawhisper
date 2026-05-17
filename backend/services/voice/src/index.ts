import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import routes from './routes.js';
import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envLocalPath = path.resolve(__dirname, '../../../../.env.local');
const envPath = existsSync(envLocalPath) ? envLocalPath : path.resolve(__dirname, '../../../../.env');

dotenv.config({ path: envPath });

const app = express();
const PORT = process.env.VOICE_SERVICE_PORT || 3004;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Serve audio files
const audioPath = path.resolve(__dirname, '../../../../databases/voice-profile/audio');
app.use('/audio', express.static(audioPath));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'voice' });
});

// Routes
app.use('/voice', routes);

// Error handling
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Voice service listening on port ${PORT}`);
});

// Made with Bob
