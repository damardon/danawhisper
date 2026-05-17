import { db, schema } from './db/index.js';
import { eq, and, desc, gte } from 'drizzle-orm';
import { randomUUID } from 'crypto';

export class ContextService {
  async addEntry(data: {
    projectId: string;
    sessionId: string;
    speaker?: string;
    content: string;
    contentType: 'transcription' | 'suggestion' | 'intervention';
    metadata?: Record<string, any>;
    relevanceScore?: number;
  }) {
    const now = new Date();
    const entry = {
      id: randomUUID(),
      projectId: data.projectId,
      sessionId: data.sessionId,
      timestamp: now,
      speaker: data.speaker,
      content: data.content,
      contentType: data.contentType,
      metadata: data.metadata ? JSON.stringify(data.metadata) : null,
      relevanceScore: data.relevanceScore ?? 1.0,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(schema.contextEntries).values(entry);
    return entry;
  }

  async getRecentContext(projectId: string, sessionId: string, limit: number = 20) {
    const entries = await db
      .select()
      .from(schema.contextEntries)
      .where(
        and(
          eq(schema.contextEntries.projectId, projectId),
          eq(schema.contextEntries.sessionId, sessionId)
        )
      )
      .orderBy(desc(schema.contextEntries.timestamp))
      .limit(limit);

    return entries.map(entry => ({
      ...entry,
      metadata: entry.metadata ? JSON.parse(entry.metadata) : null,
    }));
  }

  async getContextWindow(
    projectId: string,
    sessionId: string,
    windowMinutes: number = 10
  ) {
    const cutoffTime = new Date(Date.now() - windowMinutes * 60 * 1000);

    const entries = await db
      .select()
      .from(schema.contextEntries)
      .where(
        and(
          eq(schema.contextEntries.projectId, projectId),
          eq(schema.contextEntries.sessionId, sessionId),
          gte(schema.contextEntries.timestamp, cutoffTime)
        )
      )
      .orderBy(desc(schema.contextEntries.timestamp));

    return entries.map(entry => ({
      ...entry,
      metadata: entry.metadata ? JSON.parse(entry.metadata) : null,
    }));
  }

  async updateSummary(data: {
    projectId: string;
    sessionId: string;
    summary: string;
    keyTopics: string[];
    participants: string[];
    startTime: Date;
    endTime?: Date;
    entryCount: number;
  }) {
    const now = new Date();
    const existing = await db
      .select()
      .from(schema.contextSummaries)
      .where(
        and(
          eq(schema.contextSummaries.projectId, data.projectId),
          eq(schema.contextSummaries.sessionId, data.sessionId)
        )
      )
      .limit(1);

    const summaryData = {
      projectId: data.projectId,
      sessionId: data.sessionId,
      summary: data.summary,
      keyTopics: JSON.stringify(data.keyTopics),
      participants: JSON.stringify(data.participants),
      startTime: data.startTime,
      endTime: data.endTime ?? null,
      entryCount: data.entryCount,
      updatedAt: now,
    };

    if (existing.length > 0) {
      const existingId = existing[0]!.id;
      await db
        .update(schema.contextSummaries)
        .set(summaryData)
        .where(eq(schema.contextSummaries.id, existingId));
      return { ...summaryData, id: existingId };
    } else {
      const newSummary = {
        id: randomUUID(),
        ...summaryData,
        createdAt: now,
      };
      await db.insert(schema.contextSummaries).values(newSummary);
      return newSummary;
    }
  }

  async getSummary(projectId: string, sessionId: string) {
    const summary = await db
      .select()
      .from(schema.contextSummaries)
      .where(
        and(
          eq(schema.contextSummaries.projectId, projectId),
          eq(schema.contextSummaries.sessionId, sessionId)
        )
      )
      .limit(1);

    if (summary.length === 0) return null;

    const summaryData = summary[0]!;
    return {
      ...summaryData,
      keyTopics: JSON.parse(summaryData.keyTopics),
      participants: JSON.parse(summaryData.participants),
    };
  }

  async addRelation(data: {
    sourceEntryId: string;
    targetEntryId: string;
    relationType: 'reference' | 'continuation' | 'contradiction' | 'clarification';
    strength?: number;
  }) {
    const relation = {
      id: randomUUID(),
      sourceEntryId: data.sourceEntryId,
      targetEntryId: data.targetEntryId,
      relationType: data.relationType,
      strength: data.strength ?? 0.5,
      createdAt: new Date(),
    };

    await db.insert(schema.contextRelations).values(relation);
    return relation;
  }

  async getRelatedEntries(entryId: string) {
    const relations = await db
      .select()
      .from(schema.contextRelations)
      .where(eq(schema.contextRelations.sourceEntryId, entryId));

    const targetIds = relations.map(r => r.targetEntryId);
    if (targetIds.length === 0) return [];

    // Query each target ID separately since Drizzle doesn't support IN with arrays directly
    const entries = [];
    for (const targetId of targetIds) {
      const result = await db
        .select()
        .from(schema.contextEntries)
        .where(eq(schema.contextEntries.id, targetId));
      entries.push(...result);
    }

    return entries.map(entry => ({
      ...entry,
      metadata: entry.metadata ? JSON.parse(entry.metadata) : null,
    }));
  }
}

export const contextService = new ContextService();

// Made with Bob
