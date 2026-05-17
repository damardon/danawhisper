# Plan Mode Rules (Non-Obvious Only)

## Architectural Constraints

### Multi-Database Architecture
- **6 separate SQLite databases** by design (Session, Context, UserPrefs, Phrases, VoiceProfile, StyleProfile)
- Each service owns exactly ONE database - no shared database access
- Cross-database queries are architecturally prohibited
- Data aggregation MUST happen in application layer through service-to-service calls
- Rationale: Privacy isolation, independent backup/restore, domain-specific performance optimization

### Agent Orchestration Constraints
- Agents are NOT independent - they form a sequential pipeline
- Fixed execution order: Context → Style → Phrases → Suggestion → Quality → Voice Synthesis
- Each agent's output is input for the next - cannot be parallelized
- PromptBuilder is the aggregation point (collects Context + Style + Phrases outputs)
- Suggestion Agent receives aggregated prompt, NOT individual agent outputs

### Voice Synthesis Architecture
- Voice synthesis is NOT optional - it's a core requirement for ALL suggestions
- Two-phase architecture: Training (one-time) + Synthesis (per suggestion)
- Training requires 5-10 minutes of user audio samples (first-time setup)
- Synthesis must complete before returning suggestion response (not lazy-loaded)
- Uses synthesis_cache table to avoid re-generating identical audio
- Cache is scoped per voice_profile_id (same text + different profile = different cache entry)

### Style Learning System
- Continuous learning architecture (NOT batch processing)
- Updates happen asynchronously - MUST NOT block suggestion generation flow
- Minimum 3 occurrences threshold before auto-categorization triggers
- Tracks 8+ dimensions: tone, formality, vocabulary, rhythm, pauses, expressions, argumentation, patterns
- Uses watsonx.ai for deep analysis (not rule-based)

### Real-Time Communication Pattern
- Audio streaming uses chunked upload (NOT full file upload)
- Transcription delivery uses WebSocket (NOT HTTP polling)
- Client MUST implement reconnection logic (server doesn't buffer)
- Audio chunks sent via POST, transcription received via WebSocket (different channels)

### Service Independence
- Each backend service is independent (no direct service-to-service calls)
- All communication flows through API Gateway
- Services communicate only via API Gateway routing
- No shared state between services (except through databases)

### API Response Constraints
- Suggestion endpoint MUST return exactly 3 suggestions (not configurable)
- Each suggestion MUST include: text, type, tone, reasoning, AND audioUrl
- Audio URL must be pre-generated (not lazy-loaded or on-demand)
- Response time target: <3 seconds including voice synthesis

### Technology Stack Decisions
- Zustand for state management (NOT Redux/Context API) - architectural decision
- TanStack Query for data fetching (NOT SWR/RTK Query) - architectural decision
- Drizzle ORM for database (NOT Prisma/TypeORM) - architectural decision
- Vitest for testing (NOT Jest) - architectural decision
- node-record-lpcm16 for audio capture (NOT Web Audio API) - technical constraint

### Privacy Architecture
- All user data MUST remain local (SQLite on user's machine)
- Voice samples never leave machine except for IBM TTS training
- Transcriptions stored locally, only sent to IBM for processing (not stored in cloud)
- No cloud database, no cloud storage - privacy by design

### Performance Architecture
- Transcription latency target: <500ms from audio chunk to text
- Suggestion generation target: <3s including voice synthesis
- Voice synthesis target: <2s per suggestion
- UI responsiveness: 60fps, no blocking operations on main thread
- These are architectural requirements, not optional optimizations

### Hackathon-Specific Constraints
- 2 days planning phase (architectural design + technical planning)
- 3-4 days implementation phase (post-planning)
- All IBM Bob IDE sessions MUST be documented for evaluation
- Must demonstrate IBM technologies: watsonx.ai, watsonx Orchestrate, STT, TTS, NLU
- Success metric: Enable non-native speakers to participate effectively in English meetings