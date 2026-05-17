import { createHash, randomUUID } from 'crypto';
import type { SuggestionRequest } from '@dana-whisper/types';
import TextToSpeechV1 from 'ibm-watson/text-to-speech/v1.js';
import { IamAuthenticator } from 'ibm-watson/auth/index.js';
import { mkdir, access, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { WatsonXAI } from '@ibm-cloud/watsonx-ai';
import { IamAuthenticator as WatsonxIamAuthenticator } from '@ibm-cloud/watsonx-ai/authentication';

type SuggestionType = 'question' | 'statement' | 'proposal' | 'agreement' | 'disagreement';
type SuggestionTone = 'formal' | 'neutral' | 'casual';

export interface GeneratedSuggestion {
  id: string;
  text: string;
  type: SuggestionType;
  tone: SuggestionTone;
  reasoning: string;
  audioUrl: string;
  confidence: number;
  timestamp: number;
}

interface SuggestionBlueprint {
  text: string;
  type: SuggestionType;
  tone: SuggestionTone;
  reasoning: string;
  confidence: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_VOICE = 'en-US_AllisonV3Voice';

const VALID_TYPES: SuggestionType[] = ['question', 'statement', 'proposal', 'agreement', 'disagreement'];
const VALID_TONES: SuggestionTone[] = ['formal', 'neutral', 'casual'];

function buildKeywords(context: string) {
  const lower = context.toLowerCase();
  return {
    delivery: /deadline|timeline|budget|scope|estimate|deliver/i.test(lower),
    risk: /issue|problem|risk|blocker|concern|delay/i.test(lower),
    alignment: /agree|aligned|sounds good|exactly|right/i.test(lower),
    clarification: /clarify|clarification|question|could you|what do you mean/i.test(lower),
  };
}

function pickScenario(context: string): SuggestionBlueprint[] {
  const keywords = buildKeywords(context);

  if (keywords.delivery) {
    return [
      {
        text: 'Could we confirm the timeline and the next milestone so I can align my part with it?',
        type: 'question',
        tone: 'formal',
        reasoning: 'Useful when the discussion is focused on delivery, dates, or commitments.',
        confidence: 0.92,
      },
      {
        text: 'I think the safest path is to split this into smaller steps and review the trade-offs one by one.',
        type: 'proposal',
        tone: 'neutral',
        reasoning: 'Helps move a planning conversation toward a concrete execution path.',
        confidence: 0.88,
      },
      {
        text: 'That plan works for me, and I can take ownership of the follow-up item.',
        type: 'agreement',
        tone: 'casual',
        reasoning: 'A concise way to confirm alignment and volunteer next action.',
        confidence: 0.84,
      },
    ];
  }

  if (keywords.risk) {
    return [
      {
        text: 'Can we clarify the main blocker so we can decide what to address first?',
        type: 'question',
        tone: 'formal',
        reasoning: 'Best when someone is raising a problem, delay, or concern.',
        confidence: 0.93,
      },
      {
        text: 'I would suggest we surface the risks early and decide which one needs immediate attention.',
        type: 'proposal',
        tone: 'neutral',
        reasoning: 'Useful for steering a risk discussion toward prioritization.',
        confidence: 0.89,
      },
      {
        text: 'I agree that this needs a careful review before we move forward.',
        type: 'agreement',
        tone: 'formal',
        reasoning: 'Signals support without sounding too abrupt.',
        confidence: 0.86,
      },
    ];
  }

  if (keywords.alignment) {
    return [
      {
        text: 'That makes sense to me, and I think we are aligned on the direction.',
        type: 'agreement',
        tone: 'neutral',
        reasoning: 'Good for reinforcing consensus in a positive way.',
        confidence: 0.91,
      },
      {
        text: 'Would it help if I summarize the key point before we move on?',
        type: 'question',
        tone: 'formal',
        reasoning: 'A smooth bridge when the group is already mostly aligned.',
        confidence: 0.87,
      },
      {
        text: 'Maybe we can transition to the next topic and keep this momentum going.',
        type: 'statement',
        tone: 'casual',
        reasoning: 'Useful when the discussion needs a gentle handoff.',
        confidence: 0.83,
      },
    ];
  }

  if (keywords.clarification) {
    return [
      {
        text: 'Could you clarify what you mean by that part so I can respond accurately?',
        type: 'question',
        tone: 'formal',
        reasoning: 'A safe default when the context suggests ambiguity.',
        confidence: 0.92,
      },
      {
        text: 'I want to make sure I understood correctly before I answer.',
        type: 'statement',
        tone: 'neutral',
        reasoning: 'Lets you slow the pace without sounding defensive.',
        confidence: 0.88,
      },
      {
        text: 'Maybe we should unpack that point a bit more before deciding.',
        type: 'proposal',
        tone: 'casual',
        reasoning: 'Encourages a deeper explanation in a friendly way.',
        confidence: 0.84,
      },
    ];
  }

  return [
    {
      text: 'Could you share a bit more context so I can answer in the right way?',
      type: 'question',
      tone: 'formal',
      reasoning: 'Neutral fallback when the topic is broad or unclear.',
      confidence: 0.88,
    },
    {
      text: 'I think a good next step is to summarize the key decision before we continue.',
      type: 'proposal',
      tone: 'neutral',
      reasoning: 'Helps the meeting stay structured even without strong context clues.',
      confidence: 0.84,
    },
    {
      text: 'That sounds reasonable, and I am comfortable moving forward with it.',
      type: 'agreement',
      tone: 'casual',
      reasoning: 'A simple supportive option for general meeting flow.',
      confidence: 0.81,
    },
  ];
}

function buildRequestContext(request: SuggestionRequest) {
  const sections = [request.context.trim()];

  if (request.recentTranscript?.trim()) {
    sections.push(`Recent transcript: ${request.recentTranscript.trim()}`);
  }

  if (request.typicalPhrases?.length) {
    const phrases = request.typicalPhrases
      .slice(0, 10)
      .map((item) => {
        const bits = [item.phrase];
        if (item.translation) {
          bits.push(`(${item.translation})`);
        }
        if (item.category) {
          bits.push(`[${item.category}]`);
        }
        return bits.join(' ');
      });
    sections.push(`Typical phrases:\n${phrases.join('\n')}`);
  }

  if (request.styleProfile && Object.keys(request.styleProfile).length > 0) {
    sections.push(`Style profile:\n${JSON.stringify(request.styleProfile, null, 2)}`);
  }

  return sections.filter(Boolean).join('\n\n');
}

export class SuggestionService {
  private readonly audioStoragePath = path.resolve(__dirname, '../../../../databases/suggestions/audio');
  private textToSpeech: TextToSpeechV1 | null = null;
  private graniteClient: WatsonXAI | null = null;

  constructor(
    private readonly serviceBaseUrl: string,
    private readonly voiceServiceBaseUrl: string = process.env.VOICE_SERVICE_URL || 'http://localhost:3004'
  ) {
    mkdir(this.audioStoragePath, { recursive: true }).catch(console.error);
  }

  private getGraniteClient(): WatsonXAI | null {
    const apiKey = process.env.WATSONX_API_KEY;
    const serviceUrl = process.env.WATSONX_URL || 'https://us-south.ml.cloud.ibm.com';
    if (!apiKey) return null;
    if (!this.graniteClient) {
      this.graniteClient = new WatsonXAI({
        version: '2024-05-31',
        serviceUrl,
        authenticator: new WatsonxIamAuthenticator({ apikey: apiKey }),
      });
    }
    return this.graniteClient;
  }

  private async generateWithGranite(contextString: string): Promise<SuggestionBlueprint[] | null> {
    const client = this.getGraniteClient();
    const projectId = process.env.WATSONX_PROJECT_ID;
    if (!client || !projectId) return null;

    const systemPrompt =
      'You are a professional English meeting assistant helping a non-native English speaker.' +
      ' Given a meeting context, generate exactly 3 diverse English response suggestions.' +
      ' Return ONLY a JSON array with exactly 3 objects. Each object must have:' +
      ' "text" (the suggested English phrase, 10-25 words, professional and natural),' +
      ' "type" (one of: question, statement, proposal, agreement, disagreement),' +
      ' "tone" (one of: formal, neutral, casual),' +
      ' "reasoning" (brief explanation, max 15 words).' +
      ' Return ONLY the JSON array, no markdown, no extra text.';

    const userPrompt = `Meeting context:\n${contextString.slice(0, 1200)}\n\nGenerate 3 diverse suggestions:`;

    try {
      const response = await client.textChat({
        modelId: 'ibm/granite-3-34b-instruct',
        projectId,
        messages: [
          { role: 'system', content: systemPrompt } as any,
          { role: 'user', content: userPrompt } as any,
        ],
        maxTokens: 600,
        temperature: 0.7,
      });

      const raw = response.result.choices?.[0]?.message?.content;
      if (!raw) return null;
      const content = typeof raw === 'string' ? raw : JSON.stringify(raw);

      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) return null;

      const parsed: unknown[] = JSON.parse(jsonMatch[0]);
      if (!Array.isArray(parsed) || parsed.length < 3) return null;

      return parsed.slice(0, 3).map((item: any) => ({
        text: String(item.text ?? '').trim(),
        type: VALID_TYPES.includes(item.type) ? (item.type as SuggestionType) : 'statement',
        tone: VALID_TONES.includes(item.tone) ? (item.tone as SuggestionTone) : 'neutral',
        reasoning: String(item.reasoning ?? '').trim(),
        confidence: 0.92,
      }));
    } catch (error) {
      console.warn('[suggestion] Granite generation failed, using heuristic fallback:', (error as Error).message);
      return null;
    }
  }

  private getTextToSpeechClient() {
    const apiKey = process.env.IBM_WATSON_TTS_API_KEY;
    const serviceUrl = process.env.IBM_WATSON_TTS_URL;

    if (!apiKey || !serviceUrl) {
      return null;
    }

    if (!this.textToSpeech) {
      this.textToSpeech = new TextToSpeechV1({
        authenticator: new IamAuthenticator({
          apikey: apiKey,
        }),
        serviceUrl,
      });
    }

    return this.textToSpeech;
  }

  private generateAudioFileName(text: string) {
    return `${createHash('sha256').update(text).digest('hex')}.wav`;
  }

  private async synthesizeWithIBM(text: string) {
    const ttsClient = this.getTextToSpeechClient();

    if (!ttsClient) {
      throw new Error('IBM Watson TTS is not configured. Set IBM_WATSON_TTS_API_KEY and IBM_WATSON_TTS_URL in .env.');
    }

    const response = await ttsClient.synthesize({
      text,
      accept: 'audio/wav',
      voice: DEFAULT_VOICE,
    });

    const chunks: Buffer[] = [];
    const stream = response.result as any;

    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
  }

  private async synthesizeWithVoiceService(text: string, voiceProfileId: string) {
    const voiceServiceUrl = this.voiceServiceBaseUrl.replace(/\/$/, '');

    const response = await fetch(`${voiceServiceUrl}/voice/synthesize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        voiceProfileId,
        text,
        useCache: true,
      }),
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Voice service synthesis failed: ${response.status} ${message}`);
    }

    const payload = await response.json() as { audioUrl: string };
    return `${voiceServiceUrl}${payload.audioUrl}`;
  }

  private async ensureFallbackAudio(text: string) {
    const fileName = this.generateAudioFileName(text);
    const filePath = path.join(this.audioStoragePath, fileName);

    try {
      await access(filePath);
    } catch {
      const audioBuffer = await this.synthesizeWithIBM(text);
      await writeFile(filePath, audioBuffer);
    }

    return {
      audioUrl: `${this.serviceBaseUrl}/suggestions/audio/${fileName}`,
      filePath,
    };
  }

  private async buildAudioUrl(request: SuggestionRequest, text: string) {
    if (request.voiceProfileId) {
      try {
        return {
          audioUrl: await this.synthesizeWithVoiceService(text, request.voiceProfileId),
        };
      } catch (error) {
        console.warn('Voice service synthesis failed, falling back to IBM TTS:', error);
      }
    }

    return this.ensureFallbackAudio(text);
  }

  async generateSuggestions(request: SuggestionRequest): Promise<GeneratedSuggestion[]> {
    const requestContext = buildRequestContext(request);
    const snippet = requestContext.trim().slice(0, 180);
    const timestamp = Date.now();

    const graniteBlueprints = await this.generateWithGranite(requestContext);
    const method = graniteBlueprints ? 'granite' : 'heuristic';
    const blueprint = graniteBlueprints ?? pickScenario(requestContext);

    if (method === 'heuristic') {
      console.log('[suggestion] Using heuristic fallback (Granite unavailable or not configured)');
    }

    return Promise.all(blueprint.slice(0, 3).map(async (item) => {
      const id = randomUUID();
      const audio = await this.buildAudioUrl(request, item.text);

      return {
        id,
        text: item.text,
        type: item.type,
        tone: item.tone,
        reasoning: `${item.reasoning}${snippet ? ` Context: ${snippet}` : ''}`,
        audioUrl: audio.audioUrl,
        confidence: item.confidence,
        timestamp,
      };
    }));
  }

  async getAudioBuffer(audioFile: string) {
    const filePath = path.join(this.audioStoragePath, path.basename(audioFile));

    try {
      return await readFile(filePath);
    } catch {
      return null;
    }
  }
}

export const createSuggestionService = (serviceBaseUrl: string) =>
  new SuggestionService(serviceBaseUrl);
