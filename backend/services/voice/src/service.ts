import { db, schema } from './db/index.js';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { createHash } from 'crypto';
import TextToSpeechV1 from 'ibm-watson/text-to-speech/v1.js';
import { IamAuthenticator } from 'ibm-watson/auth/index.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

let textToSpeech: TextToSpeechV1 | null = null;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getTextToSpeechClient() {
  const apiKey = process.env.IBM_WATSON_TTS_API_KEY;
  const serviceUrl = process.env.IBM_WATSON_TTS_URL;

  if (!apiKey || !serviceUrl) {
    return null;
  }

  if (!textToSpeech) {
    textToSpeech = new TextToSpeechV1({
      authenticator: new IamAuthenticator({
        apikey: apiKey,
      }),
      serviceUrl,
    });
  }

  return textToSpeech;
}

export class VoiceService {
  private audioStoragePath = path.resolve(__dirname, '../../../../databases/voice-profile/audio');
  private readonly trainingTargetSeconds = Number(process.env.VOICE_TRAINING_TARGET_SECONDS || 30);

  constructor() {
    // Ensure audio storage directory exists
    fs.mkdir(this.audioStoragePath, { recursive: true }).catch(console.error);
  }

  async createProfile(data: {
    userId: string;
    name: string;
    language?: string;
    gender?: string;
  }) {
    const existing = await this.getProfile(data.userId);
    if (existing) {
      const trainingStatus = (
        existing.audioSamplesCount > 0 ? existing.trainingStatus : 'pending'
      ) as 'pending' | 'training' | 'completed' | 'failed';

      const updated = await this.updateProfile(data.userId, {
        name: data.name,
        trainingStatus,
        trainingProgress: existing.trainingProgress ?? 0,
      });

      return updated ?? existing;
    }

    const now = new Date();
    const profile = {
      id: randomUUID(),
      userId: data.userId,
      name: data.name,
      modelId: null,
      language: data.language || 'en-US',
      gender: data.gender || null,
      trainingStatus: 'pending',
      trainingProgress: 0,
      audioSamplesCount: 0,
      totalDuration: 0,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(schema.voiceProfiles).values(profile);
    return profile;
  }

  async getProfile(userId: string) {
    const profiles = await db
      .select()
      .from(schema.voiceProfiles)
      .where(eq(schema.voiceProfiles.userId, userId))
      .limit(1);

    return profiles.length > 0 ? profiles[0] : null;
  }

  async updateProfile(userId: string, data: {
    name?: string;
    trainingStatus?: 'pending' | 'training' | 'completed' | 'failed';
    trainingProgress?: number;
    modelId?: string;
  }) {
    const now = new Date();
    await db
      .update(schema.voiceProfiles)
      .set({
        ...data,
        updatedAt: now,
      })
      .where(eq(schema.voiceProfiles.userId, userId));

    return this.getProfile(userId);
  }

  async synthesize(data: {
    voiceProfileId: string;
    text: string;
    ssml?: string;
    useCache?: boolean;
  }) {
    const { voiceProfileId, text, ssml, useCache = true } = data;

    // Check cache first
    if (useCache) {
      const textHash = this.generateTextHash(text, ssml);
      const cached = await this.getCachedSynthesis(voiceProfileId, textHash);
      
      if (cached) {
        // Update hit count and last accessed
        await db
          .update(schema.synthesisCache)
          .set({
            hitCount: cached.hitCount + 1,
            lastAccessed: new Date(),
          })
          .where(eq(schema.synthesisCache.id, cached.id));

        return {
          audioUrl: cached.audioUrl,
          duration: cached.duration,
          fromCache: true,
        };
      }
    }

    // Get voice profile
    const profiles = await db
      .select()
      .from(schema.voiceProfiles)
      .where(eq(schema.voiceProfiles.id, voiceProfileId))
      .limit(1);

    if (profiles.length === 0) {
      throw new Error('Voice profile not found');
    }

    const profile = profiles[0]!;
    const ttsClient = getTextToSpeechClient();

    if (!ttsClient) {
      throw new Error('IBM Watson TTS is not configured. Set IBM_WATSON_TTS_API_KEY and IBM_WATSON_TTS_URL in .env.');
    }

    // Synthesize with IBM Watson TTS
    const synthesizeParams: any = {
      text: ssml || text,
      accept: 'audio/wav',
      voice: this.getVoiceForProfile(profile),
    };

    if (profile.modelId) {
      synthesizeParams.customizationId = profile.modelId;
    } else {
      console.warn(
        '[voice] Voice customization not configured for profile %s. Using standard IBM TTS voice. ' +
        'Real voice cloning requires a provisioned IBM Watson TTS custom voice model. ' +
        'Set the model ID via the WATSONX_TTS_CUSTOM_MODEL_ID env var and attach it to the profile.',
        voiceProfileId
      );
    }

    const response = await ttsClient.synthesize(synthesizeParams);
    
    // Convert ReadableStream to Buffer
    const chunks: Buffer[] = [];
    const stream = response.result as any;
    
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }
    
    const audioBuffer = Buffer.concat(chunks);

    // Save audio file
    const fileName = `${randomUUID()}.wav`;
    const filePath = path.join(this.audioStoragePath, fileName);
    await fs.writeFile(filePath, audioBuffer);

    const audioUrl = `/audio/${fileName}`;
    const fileSize = audioBuffer.length;

    // Cache the synthesis
    if (useCache) {
      const textHash = this.generateTextHash(text, ssml);
      await this.cacheSynthesis({
        voiceProfileId,
        textHash,
        text,
        ssml: ssml || null,
        audioUrl,
        fileSize,
      });
    }

    // Record in history
    await this.recordSynthesis({
      voiceProfileId,
      text,
      ssml: ssml || null,
      audioUrl,
    });

    return {
      audioUrl,
      duration: null, // Could be calculated from audio file
      fromCache: false,
    };
  }

  private getVoiceForProfile(profile: any): string {
    // Map language and gender to IBM Watson voice
    const language = profile.language || 'en-US';
    const gender = profile.gender || 'female';

    const voiceMap: Record<string, Record<string, string>> = {
      'en-US': {
        female: 'en-US_AllisonV3Voice',
        male: 'en-US_MichaelV3Voice',
        neutral: 'en-US_AllisonV3Voice',
      },
      'es-ES': {
        female: 'es-ES_LauraV3Voice',
        male: 'es-ES_EnriqueV3Voice',
        neutral: 'es-ES_LauraV3Voice',
      },
    };

    return voiceMap[language]?.[gender] || 'en-US_AllisonV3Voice';
  }

  private generateTextHash(text: string, ssml?: string): string {
    const content = ssml || text;
    return createHash('sha256').update(content).digest('hex');
  }

  private async getCachedSynthesis(voiceProfileId: string, textHash: string) {
    const cached = await db
      .select()
      .from(schema.synthesisCache)
      .where(
        and(
          eq(schema.synthesisCache.voiceProfileId, voiceProfileId),
          eq(schema.synthesisCache.textHash, textHash)
        )
      )
      .limit(1);

    return cached.length > 0 ? cached[0] : null;
  }

  private async cacheSynthesis(data: {
    voiceProfileId: string;
    textHash: string;
    text: string;
    ssml: string | null;
    audioUrl: string;
    fileSize: number;
  }) {
    const now = new Date();
    const cache = {
      id: randomUUID(),
      voiceProfileId: data.voiceProfileId,
      textHash: data.textHash,
      text: data.text,
      ssml: data.ssml,
      audioUrl: data.audioUrl,
      audioFormat: 'audio/wav',
      duration: null,
      fileSize: data.fileSize,
      hitCount: 0,
      lastAccessed: now,
      createdAt: now,
    };

    await db.insert(schema.synthesisCache).values(cache);
  }

  private async recordSynthesis(data: {
    voiceProfileId: string;
    text: string;
    ssml: string | null;
    audioUrl: string;
  }) {
    const history = {
      id: randomUUID(),
      voiceProfileId: data.voiceProfileId,
      text: data.text,
      ssml: data.ssml,
      audioUrl: data.audioUrl,
      duration: null,
      sessionId: null,
      context: null,
      timestamp: new Date(),
    };

    await db.insert(schema.synthesisHistory).values(history);
  }

  async addAudioSample(data: {
    voiceProfileId: string;
    fileName: string;
    filePath: string;
    duration: number;
    fileSize: number;
    transcription?: string;
  }) {
    const sample = {
      id: randomUUID(),
      voiceProfileId: data.voiceProfileId,
      fileName: data.fileName,
      filePath: data.filePath,
      duration: data.duration,
      fileSize: data.fileSize,
      sampleRate: 16000,
      channels: 1,
      format: 'wav',
      transcription: data.transcription || null,
      quality: null,
      uploadedAt: new Date(),
    };

    await db.insert(schema.audioSamples).values(sample);

    // Update profile stats
    const profile = await db
      .select()
      .from(schema.voiceProfiles)
      .where(eq(schema.voiceProfiles.id, data.voiceProfileId))
      .limit(1);

    if (profile.length > 0) {
      const currentProfile = profile[0]!;
      const totalDuration = currentProfile.totalDuration + data.duration;
      const trainingProgress = Math.min(
        100,
        Math.round((totalDuration / this.trainingTargetSeconds) * 100)
      );
      const trainingStatus: 'pending' | 'training' | 'completed' | 'failed' = totalDuration >= this.trainingTargetSeconds
        ? 'completed'
        : 'training';

      if (trainingStatus === 'completed') {
        console.info(
          '[voice] Audio sample collection complete for profile %s (%ds collected). ' +
          'Audio samples are stored locally. To enable IBM Watson TTS voice customization, ' +
          'provision a custom voice model separately and set WATSONX_TTS_CUSTOM_MODEL_ID.',
          data.voiceProfileId,
          Math.round(totalDuration)
        );
      }

      await db
        .update(schema.voiceProfiles)
        .set({
          audioSamplesCount: currentProfile.audioSamplesCount + 1,
          totalDuration,
          trainingProgress,
          trainingStatus,
          updatedAt: new Date(),
        })
        .where(eq(schema.voiceProfiles.id, data.voiceProfileId));
    }

    return sample;
  }

  async getAudioSamples(voiceProfileId: string) {
    return await db
      .select()
      .from(schema.audioSamples)
      .where(eq(schema.audioSamples.voiceProfileId, voiceProfileId));
  }

  async getSynthesisHistory(voiceProfileId: string, limit: number = 50) {
    return await db
      .select()
      .from(schema.synthesisHistory)
      .where(eq(schema.synthesisHistory.voiceProfileId, voiceProfileId))
      .limit(limit);
  }

  voiceCloningAvailable(profileModelId?: string | null): { available: boolean; reason?: string } {
    if (!profileModelId) {
      return {
        available: false,
        reason:
          'No IBM Watson TTS custom voice model attached to this profile. ' +
          'Voice cloning requires a model provisioned via IBM Watson TTS custom models API.',
      };
    }
    if (!process.env.IBM_WATSON_TTS_API_KEY || !process.env.IBM_WATSON_TTS_URL) {
      return {
        available: false,
        reason: 'IBM Watson TTS credentials not configured (IBM_WATSON_TTS_API_KEY / IBM_WATSON_TTS_URL).',
      };
    }
    return { available: true };
  }
}

export const voiceService = new VoiceService();

// Made with Bob
