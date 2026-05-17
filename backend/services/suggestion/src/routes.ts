import { Router } from 'express';
import path from 'path';
import { SuggestionRequestSchema } from '@dana-whisper/types';
import type { SuggestionService } from './service.js';

export function createSuggestionRoutes(suggestionService: SuggestionService): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'suggestion' });
  });

  router.post('/generate', async (req, res) => {
    const parsed = SuggestionRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        details: parsed.error.flatten(),
      });
    }

    const suggestions = await suggestionService.generateSuggestions(parsed.data);

    return res.json({
      suggestions,
      generatedAt: new Date().toISOString(),
    });
  });

  router.get('/audio/:audioFile', async (req, res) => {
    const { audioFile } = req.params;
    const audio = await suggestionService.getAudioBuffer(path.basename(audioFile));

    if (!audio) {
      return res.status(404).json({ error: 'Audio not found' });
    }

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'no-store');
    res.send(audio);
  });

  return router;
}
