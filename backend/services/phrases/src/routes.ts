import { Router } from 'express';
import { z } from 'zod';
import { phrasesService } from './service.js';

const router: Router = Router();

// Validation schemas
const addPhraseSchema = z.object({
  userId: z.string().uuid(),
  phrase: z.string().min(1),
  translation: z.string().min(1),
  category: z.string().min(1),
  context: z.record(z.any()).optional(),
  isAutoLearned: z.boolean().optional(),
});

const updatePhraseSchema = z.object({
  phrase: z.string().min(1).optional(),
  translation: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  confidence: z.number().min(0).max(1).optional(),
});

const addVariationSchema = z.object({
  basePhraseId: z.string().uuid(),
  variation: z.string().min(1),
  similarityScore: z.number().min(0).max(1),
});

const recordUsageSchema = z.object({
  phraseId: z.string().uuid(),
  sessionId: z.string().uuid(),
  context: z.record(z.any()).optional(),
  wasEffective: z.boolean().optional(),
  userFeedback: z.string().optional(),
});

const addCategorySchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  sortOrder: z.number().int().optional(),
});

// POST /phrases - Add new phrase
router.post('/', async (req, res) => {
  try {
    const data = addPhraseSchema.parse(req.body);
    const phrase = await phrasesService.addPhrase(data);
    res.status(201).json(phrase);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error adding phrase:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /phrases/:id - Get phrase by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const phrase = await phrasesService.getPhrase(id);
    
    if (!phrase) {
      return res.status(404).json({ error: 'Phrase not found' });
    }
    
    res.json(phrase);
  } catch (error) {
    console.error('Error getting phrase:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /phrases/user/:userId - Get user's phrases
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { category } = req.query;
    
    const phrases = await phrasesService.getUserPhrases(
      userId,
      category as string | undefined
    );
    
    res.json(phrases);
  } catch (error) {
    console.error('Error getting user phrases:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /phrases/search/:userId - Search phrases
router.get('/search/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { q } = req.query;
    
    if (!q) {
      return res.status(400).json({ error: 'Search term (q) is required' });
    }
    
    const phrases = await phrasesService.searchPhrases(userId, q as string);
    res.json(phrases);
  } catch (error) {
    console.error('Error searching phrases:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /phrases/:id - Update phrase
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = updatePhraseSchema.parse(req.body);
    
    const phrase = await phrasesService.updatePhrase(id, data);
    
    if (!phrase) {
      return res.status(404).json({ error: 'Phrase not found' });
    }
    
    res.json(phrase);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error updating phrase:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// DELETE /phrases/:id - Delete phrase
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await phrasesService.deletePhrase(id);
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting phrase:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /phrases/:id/increment - Increment usage
router.post('/:id/increment', async (req, res) => {
  try {
    const { id } = req.params;
    const phrase = await phrasesService.incrementUsage(id);
    
    if (!phrase) {
      return res.status(404).json({ error: 'Phrase not found' });
    }
    
    res.json(phrase);
  } catch (error) {
    console.error('Error incrementing usage:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /phrases/variations - Add variation
router.post('/variations', async (req, res) => {
  try {
    const data = addVariationSchema.parse(req.body);
    const variation = await phrasesService.addVariation(data);
    res.status(201).json(variation);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error adding variation:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /phrases/:id/variations - Get variations
router.get('/:id/variations', async (req, res) => {
  try {
    const { id } = req.params;
    const variations = await phrasesService.getVariations(id);
    res.json(variations);
  } catch (error) {
    console.error('Error getting variations:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /phrases/usage - Record usage
router.post('/usage', async (req, res) => {
  try {
    const data = recordUsageSchema.parse(req.body);
    const usage = await phrasesService.recordUsage(data);
    res.status(201).json(usage);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error recording usage:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /phrases/:id/history - Get usage history
router.get('/:id/history', async (req, res) => {
  try {
    const { id } = req.params;
    const { limit } = req.query;
    
    const history = await phrasesService.getUsageHistory(
      id,
      limit ? parseInt(limit as string) : undefined
    );
    
    res.json(history);
  } catch (error) {
    console.error('Error getting usage history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /phrases/categories - Get all categories
router.get('/categories/all', async (_req, res) => {
  try {
    const categories = await phrasesService.getCategories();
    res.json(categories);
  } catch (error) {
    console.error('Error getting categories:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /phrases/categories - Add category
router.post('/categories', async (_req, res) => {
  try {
    const data = addCategorySchema.parse(_req.body);
    const category = await phrasesService.addCategory(data);
    res.status(201).json(category);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error adding category:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

export default router;

// Made with Bob
