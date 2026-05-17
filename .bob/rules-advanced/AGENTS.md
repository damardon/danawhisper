# Advanced Mode Rules (Non-Obvious Only)

## Critical Coding Patterns

### Database Access
- **NEVER** write cross-database JOIN queries - SQLite databases are separate files
- Must aggregate data in application layer using service-to-service calls
- Each service owns exactly one database (e.g., PhrasesService → PhrasesDB only)

### Agent Orchestration
- Agents MUST execute sequentially in fixed order: Context → Style → Phrases → Suggestion → Quality
- PromptBuilder aggregates outputs from first 3 agents before calling Suggestion Agent
- **Do NOT** parallelize agent calls - each depends on previous outputs

### Voice Synthesis
- ALL suggestions require audio synthesis (not optional)
- Use synthesis_cache table with text_hash to avoid re-generating identical audio
- Cache is per voice_profile_id - same text with different profiles = different cache entries
- SSML markup required for rhythm/pause control (not plain text to TTS)

### Style Learning
- Style profile updates are async - don't await in suggestion generation flow
- Minimum 3 occurrences before auto-categorizing a phrase
- `metric_name` in style_metrics is free-form string (no enum validation)

### API Response Format
- Suggestion endpoint ALWAYS returns exactly 3 suggestions (not 1, not 5)
- Each suggestion MUST include: text, type, tone, reasoning, audioUrl
- Audio URL must be generated before returning response (not lazy-loaded)

### WebSocket Patterns
- Transcription uses WebSocket for real-time streaming (not HTTP polling)
- Audio chunks sent via POST, transcription received via WebSocket
- Client must handle reconnection logic (server doesn't buffer missed messages)

### TypeScript Patterns
- Use Zod schemas at ALL API boundaries (frontend ↔ backend)
- Zustand for state (NOT Redux/Context API)
- TanStack Query for data fetching (NOT SWR/RTK Query)
- Drizzle ORM for database (NOT Prisma/TypeORM)

### Testing
- Tests co-located with source files (NOT separate test/ directory)
- Use Vitest (NOT Jest)
- Pattern: `*.test.ts` or `*.spec.ts`
- Integration tests must mock IBM Cloud services with test credentials

## Access To
- MCP tools (available in Advanced mode)
- Browser tools (available in Advanced mode)