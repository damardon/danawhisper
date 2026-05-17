import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import routes from './routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envLocalPath = path.resolve(__dirname, '../../../../.env.local');
const envPath = existsSync(envLocalPath) ? envLocalPath : path.resolve(__dirname, '../../../../.env');

dotenv.config({ path: envPath });

const app = express();
const PORT = process.env.TRANSLATION_SERVICE_PORT || 3007;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'translation' });
});

app.use('/translation', routes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Translation service listening on port ${PORT}`);
});
