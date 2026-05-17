import { Router } from 'express';
import { z } from 'zod';
import { voiceService } from './service.js';

const router: Router = Router();

// Validation schemas
const createProfileSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().min(1),
  language: z.string().optional(),
  gender: z.enum(['male', 'female', 'neutral']).optional(),
});

const synthesizeSchema = z.object({
  voiceProfileId: z.string().uuid(),
  text: z.string().min(1),
  ssml: z.string().optional(),
  useCache: z.boolean().optional(),
});

const addAudioSampleSchema = z.object({
  voiceProfileId: z.string().uuid(),
  fileName: z.string().min(1),
  filePath: z.string().min(1),
  duration: z.number().positive(),
  fileSize: z.number().positive(),
  transcription: z.string().optional(),
});

// POST /voice/profiles - Create voice profile
router.post('/profiles', async (req, res) => {
  try {
    const data = createProfileSchema.parse(req.body);
    const profile = await voiceService.createProfile(data);
    res.status(201).json(profile);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error creating profile:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /voice/profiles/:userId - Get voice profile
router.get('/profiles/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const profile = await voiceService.getProfile(userId);
    
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    
    res.json(profile);
  } catch (error) {
    console.error('Error getting profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /voice/profiles/:userId - Update voice profile
router.put('/profiles/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const profile = await voiceService.updateProfile(userId, req.body);
    
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    
    res.json(profile);
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /voice/synthesize - Synthesize speech
router.post('/synthesize', async (req, res) => {
  try {
    const data = synthesizeSchema.parse(req.body);
    const result = await voiceService.synthesize(data);
    res.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error synthesizing speech:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// POST /voice/samples - Add audio sample
router.post('/samples', async (req, res) => {
  try {
    const data = addAudioSampleSchema.parse(req.body);
    const sample = await voiceService.addAudioSample(data);
    res.status(201).json(sample);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error adding audio sample:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /voice/samples/:voiceProfileId - Get audio samples
router.get('/samples/:voiceProfileId', async (req, res) => {
  try {
    const { voiceProfileId } = req.params;
    const samples = await voiceService.getAudioSamples(voiceProfileId);
    res.json(samples);
  } catch (error) {
    console.error('Error getting audio samples:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /voice/history/:voiceProfileId - Get synthesis history
router.get('/history/:voiceProfileId', async (req, res) => {
  try {
    const { voiceProfileId } = req.params;
    const { limit } = req.query;
    
    const history = await voiceService.getSynthesisHistory(
      voiceProfileId,
      limit ? parseInt(limit as string) : undefined
    );
    
    res.json(history);
  } catch (error) {
    console.error('Error getting synthesis history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

// Made with Bob
