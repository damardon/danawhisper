import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { createSuggestionService } from './service.js';
import { createSuggestionRoutes } from './routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envLocalPath = path.resolve(__dirname, '../../../../.env.local');
const envPath = existsSync(envLocalPath) ? envLocalPath : path.resolve(__dirname, '../../../../.env');

dotenv.config({ path: envPath });

const app = express();
const PORT = process.env.SUGGESTION_SERVICE_PORT || 3005;
const serviceBaseUrl = process.env.SUGGESTION_SERVICE_URL || `http://localhost:${PORT}`;

const suggestionService = createSuggestionService(serviceBaseUrl);

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/suggestions', createSuggestionRoutes(suggestionService));

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Suggestion service listening on port ${PORT}`);
});
