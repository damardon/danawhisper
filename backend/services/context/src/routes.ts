import { Router } from 'express';
import { z } from 'zod';
import { contextService } from './service.js';

const router: Router = Router();

// Validation schemas
const addEntrySchema = z.object({
  projectId: z.string().uuid(),
  sessionId: z.string().uuid(),
  speaker: z.string().optional(),
  content: z.string().min(1),
  contentType: z.enum(['transcription', 'suggestion', 'intervention']),
  metadata: z.record(z.any()).optional(),
  relevanceScore: z.number().min(0).max(1).optional(),
});

const updateSummarySchema = z.object({
  projectId: z.string().uuid(),
  sessionId: z.string().uuid(),
  summary: z.string().min(1),
  keyTopics: z.array(z.string()),
  participants: z.array(z.string()),
  startTime: z.string().datetime(),
  endTime: z.string().datetime().optional(),
  entryCount: z.number().int().min(0),
});

const addRelationSchema = z.object({
  sourceEntryId: z.string().uuid(),
  targetEntryId: z.string().uuid(),
  relationType: z.enum(['reference', 'continuation', 'contradiction', 'clarification']),
  strength: z.number().min(0).max(1).optional(),
});

// POST /context/entries - Add new context entry
router.post('/entries', async (req, res) => {
  try {
    const data = addEntrySchema.parse(req.body);
    const entry = await contextService.addEntry(data);
    res.status(201).json(entry);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error adding context entry:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /context/entries/recent - Get recent context entries
router.get('/entries/recent', async (req, res) => {
  try {
    const { projectId, sessionId, limit } = req.query;
    
    if (!projectId || !sessionId) {
      return res.status(400).json({ error: 'projectId and sessionId are required' });
    }

    const entries = await contextService.getRecentContext(
      projectId as string,
      sessionId as string,
      limit ? parseInt(limit as string) : undefined
    );
    
    res.json(entries);
  } catch (error) {
    console.error('Error getting recent context:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /context/entries/window - Get context window
router.get('/entries/window', async (req, res) => {
  try {
    const { projectId, sessionId, windowMinutes } = req.query;
    
    if (!projectId || !sessionId) {
      return res.status(400).json({ error: 'projectId and sessionId are required' });
    }

    const entries = await contextService.getContextWindow(
      projectId as string,
      sessionId as string,
      windowMinutes ? parseInt(windowMinutes as string) : undefined
    );
    
    res.json(entries);
  } catch (error) {
    console.error('Error getting context window:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /context/summary - Update context summary
router.post('/summary', async (req, res) => {
  try {
    const data = updateSummarySchema.parse(req.body);
    const summary = await contextService.updateSummary({
      ...data,
      startTime: new Date(data.startTime),
      endTime: data.endTime ? new Date(data.endTime) : undefined,
    });
    res.json(summary);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error updating summary:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /context/summary - Get context summary
router.get('/summary', async (req, res) => {
  try {
    const { projectId, sessionId } = req.query;
    
    if (!projectId || !sessionId) {
      return res.status(400).json({ error: 'projectId and sessionId are required' });
    }

    const summary = await contextService.getSummary(
      projectId as string,
      sessionId as string
    );
    
    if (!summary) {
      return res.status(404).json({ error: 'Summary not found' });
    }
    
    res.json(summary);
  } catch (error) {
    console.error('Error getting summary:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /context/relations - Add context relation
router.post('/relations', async (req, res) => {
  try {
    const data = addRelationSchema.parse(req.body);
    const relation = await contextService.addRelation(data);
    res.status(201).json(relation);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: error.errors });
    } else {
      console.error('Error adding relation:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /context/entries/:id/related - Get related entries
router.get('/entries/:id/related', async (req, res) => {
  try {
    const { id } = req.params;
    const entries = await contextService.getRelatedEntries(id);
    res.json(entries);
  } catch (error) {
    console.error('Error getting related entries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

// Made with Bob
