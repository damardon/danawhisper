import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';
import { WatsonXAI } from '@ibm-cloud/watsonx-ai';
import { IamAuthenticator } from '@ibm-cloud/watsonx-ai/authentication';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const phrasesDbPath = path.resolve(__dirname, '../../../../databases/phrases/phrases.db');

const glossary: Record<string, Record<string, string>> = {
  es: {
    'we are getting up to speed on': 'we are getting up to speed on',
    'vamos a revisar': 'we will review',
    'seguimos': 'we are on track',
    'bloqueado': 'blocked',
    'actualización': 'update',
    'reunión': 'meeting',
    'prioridad': 'priority',
    'cliente': 'client',
    'dependencia': 'dependency',
    'aprobación': 'approval',
    'alcance': 'scope',
    'siguiente paso': 'next step',
  },
};

let phrasesDb: any = null;

function getPhrasesDb() {
  if (!existsSync(phrasesDbPath)) {
    return null;
  }

  if (!phrasesDb) {
    phrasesDb = new Database(phrasesDbPath, { readonly: true });
  }

  return phrasesDb;
}

function normalize(text: string) {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

function translateByDictionary(text: string, sourceLanguage: string, targetLanguage: string) {
  if (sourceLanguage === targetLanguage) {
    return text;
  }

  const sourceGlossary = glossary[sourceLanguage] || {};
  let translated = ` ${text} `;

  Object.entries(sourceGlossary).forEach(([source, target]) => {
    const regex = new RegExp(`\\b${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    translated = translated.replace(regex, target);
  });

  if (targetLanguage === 'en') {
    return translated.trim();
  }

  return translated.trim();
}

export class TranslationService {
  private graniteClient: WatsonXAI | null = null;

  private getGraniteClient(): WatsonXAI | null {
    const apiKey = process.env.WATSONX_API_KEY;
    const serviceUrl = process.env.WATSONX_URL || 'https://us-south.ml.cloud.ibm.com';
    if (!apiKey) return null;
    if (!this.graniteClient) {
      this.graniteClient = new WatsonXAI({
        version: '2024-05-31',
        serviceUrl,
        authenticator: new IamAuthenticator({ apikey: apiKey }),
      });
    }
    return this.graniteClient;
  }

  private async translateWithGranite(
    text: string,
    sourceLanguage: string,
    targetLanguage: string
  ): Promise<string | null> {
    const client = this.getGraniteClient();
    const projectId = process.env.WATSONX_PROJECT_ID;
    if (!client || !projectId) return null;

    const langName = sourceLanguage === 'es' ? 'Spanish' : sourceLanguage;
    const targetName = targetLanguage === 'en' ? 'English' : targetLanguage;

    const prompt =
      `Translate the following ${langName} text to natural professional ${targetName} ` +
      `for a corporate meeting context. Return ONLY the translated text, nothing else:\n\n${text}`;

    try {
      const response = await client.textChat({
        modelId: 'ibm/granite-3-8b-instruct',
        projectId,
        messages: [{ role: 'user', content: prompt } as any],
        maxTokens: 256,
        temperature: 0.2,
      });

      const raw = response.result.choices?.[0]?.message?.content;
      if (!raw) return null;
      const result = (typeof raw === 'string' ? raw : JSON.stringify(raw)).trim();
      return result || null;
    } catch (error) {
      console.warn('[translation] Granite translation failed, using dictionary fallback:', (error as Error).message);
      return null;
    }
  }

  async translate(data: {
    text: string;
    sourceLanguage?: string;
    targetLanguage?: string;
  }) {
    const text = data.text.trim();
    const sourceLanguage = data.sourceLanguage || 'es';
    const targetLanguage = data.targetLanguage || 'en';

    const db = getPhrasesDb();
    if (db) {
      const exact = db
        .prepare('SELECT translation FROM learned_phrases WHERE lower(trim(phrase)) = ? LIMIT 1')
        .get(normalize(text)) as { translation?: string } | undefined;

      if (exact?.translation) {
        return {
          text: exact.translation,
          sourceLanguage,
          targetLanguage,
          method: 'phrase-memory',
        };
      }
    }

    const graniteResult = await this.translateWithGranite(text, sourceLanguage, targetLanguage);
    if (graniteResult) {
      return {
        text: graniteResult,
        sourceLanguage,
        targetLanguage,
        method: 'granite',
      };
    }

    return {
      text: translateByDictionary(text, sourceLanguage, targetLanguage),
      sourceLanguage,
      targetLanguage,
      method: 'dictionary-fallback',
    };
  }
}

export const translationService = new TranslationService();
