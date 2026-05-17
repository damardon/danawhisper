import { Router } from 'express';
import { z } from 'zod';
import { translationService } from './service.js';

const router: Router = Router();

const translateSchema = z.object({
  text: z.string().min(1),
  sourceLanguage: z.string().optional(),
  targetLanguage: z.string().optional(),
});

router.post('/translate', async (req, res) => {
  try {
    const data = translateSchema.parse(req.body);
    const result = await translationService.translate(data);
    res.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }

    console.error('Error translating text:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
