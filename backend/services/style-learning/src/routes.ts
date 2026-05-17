import { Router } from 'express';
import { z } from 'zod';
import { styleLearningService } from './service.js';

const router: Router = Router();

const learnSchema = z.object({
  userId: z.string().uuid(),
  sessionId: z.string().uuid().optional(),
  source: z.string().optional(),
  text: z.string().min(1),
});

router.get('/:userId', async (req, res) => {
  try {
    const profile = await styleLearningService.getProfile(req.params.userId);
    if (!profile) {
      return res.status(404).json({ error: 'Style profile not found' });
    }

    res.json(profile);
  } catch (error) {
    console.error('Error getting style profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/learn', async (req, res) => {
  try {
    const data = learnSchema.parse(req.body);
    const profile = await styleLearningService.learnFromText(data);
    res.status(201).json(profile);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error learning style:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

router.post('/profiles', async (req, res) => {
  try {
    const payload = z.object({ userId: z.string().uuid() }).parse(req.body);
    const profile = await styleLearningService.createProfile(payload.userId);
    res.status(201).json(profile);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error creating style profile:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

export default router;
