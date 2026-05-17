import { z } from 'zod';

// Suggestion Types
export const SuggestionSchema = z.object({
  text: z.string(),
  type: z.enum(['question', 'statement', 'proposal', 'agreement', 'disagreement']),
  tone: z.enum(['formal', 'neutral', 'casual']),
  reasoning: z.string(),
  audioUrl: z.string(),
});

export type Suggestion = z.infer<typeof SuggestionSchema>;

export const SuggestionRequestSchema = z.object({
  context: z.string(),
  projectId: z.string().optional(),
  userId: z.string(),
  voiceProfileId: z.string().optional(),
  recentTranscript: z.string().optional(),
  typicalPhrases: z.array(z.object({
    phrase: z.string(),
    translation: z.string().nullable().optional(),
    category: z.string().nullable().optional(),
    frequency: z.number().nullable().optional(),
  })).optional(),
  styleProfile: z.record(z.any()).optional(),
});

export type SuggestionRequest = z.infer<typeof SuggestionRequestSchema>;

// Transcription Types
export const TranscriptionSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  speakerId: z.string().optional(),
  text: z.string(),
  timestamp: z.date(),
  confidence: z.number().min(0).max(1),
  language: z.string().default('en'),
});

export type Transcription = z.infer<typeof TranscriptionSchema>;

// Context Types
export const ProjectContextSchema = z.object({
  id: z.string(),
  name: z.string(),
  client: z.string().optional(),
  description: z.string().optional(),
  status: z.string().optional(),
});

export type ProjectContext = z.infer<typeof ProjectContextSchema>;

// Voice Profile Types
export const VoiceProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  modelId: z.string().nullable().optional(),
  language: z.string().default('en-US'),
  gender: z.enum(['male', 'female', 'neutral']).nullable().optional(),
  audioSamplesCount: z.number().default(0),
  totalDuration: z.number().default(0),
  trainingProgress: z.number().default(0),
  trainingStatus: z.enum(['pending', 'training', 'completed', 'failed']).default('pending'),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type VoiceProfile = z.infer<typeof VoiceProfileSchema>;

// Style Profile Types
export const StyleProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  preferredLength: z.enum(['concise', 'moderate', 'detailed']),
  formalityLevel: z.number().min(1).max(5),
  directness: z.number().min(1).max(5),
  vocabularyLevel: z.enum(['simple', 'professional', 'technical']),
  wordsPerMinute: z.number(),
  pauseFrequency: z.enum(['rare', 'moderate', 'frequent']),
  pauseDuration: z.enum(['short', 'medium', 'long']),
  argumentationStyle: z.enum(['deductive', 'inductive', 'mixed']),
  questionFrequency: z.number().min(0).max(1),
});

export type StyleProfile = z.infer<typeof StyleProfileSchema>;

// Agent Response Types
export const ContextAgentResponseSchema = z.object({
  entities: z.object({
    people: z.array(z.string()),
    projects: z.array(z.string()),
    dates: z.array(z.string()),
    decisions: z.array(z.string()),
  }),
  topics: z.array(z.string()),
  blockers: z.array(z.string()),
  sentiment: z.enum(['positive', 'neutral', 'negative']),
});

export type ContextAgentResponse = z.infer<typeof ContextAgentResponseSchema>;

export const PhrasesAgentResponseSchema = z.object({
  relevantPhrases: z.array(
    z.object({
      text: z.string(),
      category: z.string(),
      frequency: z.number(),
      lastUsed: z.string(),
      context: z.string(),
    })
  ),
});

export type PhrasesAgentResponse = z.infer<typeof PhrasesAgentResponseSchema>;

// API Response Types
export const ApiErrorSchema = z.object({
  error: z.string(),
  message: z.string(),
  statusCode: z.number(),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;

export const ApiSuccessSchema = z.object({
  success: z.boolean(),
  data: z.unknown(),
});

export type ApiSuccess = z.infer<typeof ApiSuccessSchema>;

// Made with Bob
