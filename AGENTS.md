# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Project Overview
Dana Whisper - Real-time AI assistant for non-native English speakers in corporate meetings. Electron desktop app with Node.js backend services.

## Critical Architecture Decisions

### Multi-Database Strategy (Non-Standard)
- **6 separate SQLite databases** instead of single DB (Session, Context, UserPrefs, Phrases, VoiceProfile, StyleProfile)
- Rationale: Privacy isolation, independent backup/restore, performance optimization per domain
- **IMPORTANT**: Cross-database queries NOT supported - must aggregate data in application layer

### Agent Orchestration Pattern
- **watsonx Orchestrate** manages 5 specialized agents (Context, Style, Phrases, Suggestion, Quality)
- Agents run sequentially, NOT in parallel - output of one feeds into next
- Flow: Context → Style → Phrases → Suggestion → Quality → Voice Synthesis
- **Critical**: PromptBuilder aggregates all agent outputs before calling Suggestion Agent

### Voice Cloning Requirements
- **First-time setup**: Requires 5-10 minutes of user audio samples
- Training is one-time, profile stored in VoiceProfileDB
- **All suggestions** must include synthesized audio (not optional)
- Uses IBM Watson TTS Custom Voice Model with SSML for fine control

### Style Learning (Continuous)
- System learns user's conversational style in real-time from every intervention
- Tracks: tone, formality, vocabulary, rhythm, pauses, idiomatic expressions, argumentation patterns
- **Non-obvious**: Style profile updates happen asynchronously, don't block suggestion generation
- Minimum 3 uses before a phrase is auto-learned and categorized

## Technology Stack Specifics

### Frontend (Electron)
- Electron v28.x + TypeScript v5.3+ + React v18.2+ + Vite v5.x
- State: Zustand (NOT Redux/Context API)
- Data fetching: TanStack Query (NOT SWR/RTK Query)
- Validation: Zod schemas required for all API boundaries

### Backend Services
- Node.js v20.x LTS + TypeScript v5.3+ + Express v4.18+
- Real-time: Socket.io v4.6+ (WebSocket for transcription stream)
- ORM: Drizzle ORM v0.29+ (NOT Prisma/TypeORM)
- **Critical**: Each service is independent, communicates only through API Gateway
- **Node version enforcement**: `.nvmrc` pins Node 20. Running on Node 21+ breaks `better-sqlite3` native build. Always `nvm use` before `pnpm install`.
- **pnpm must come from nvm's Node, not Homebrew**: Homebrew pnpm (v10+) requires Node 22+ and crashes under Node 20 with `ERR_UNKNOWN_BUILTIN_MODULE: node:sqlite`. After `nvm use`, run `npm install -g pnpm@10` to install pnpm under nvm's Node. Verify: `which pnpm` must resolve inside `~/.nvm/versions/node/v20.x.x/bin/`. If it still points to `/opt/homebrew/bin/pnpm`, open a new terminal, run `nvm use` first, then reinstall via npm.
- **`tsx` not found on first install**: If a service fails with `tsx: command not found`, it means `pnpm install` was not run from the workspace root. Run `pnpm install` at the root — pnpm links `tsx` into each service's `node_modules/.bin`. If native addons fail, use `pnpm install --ignore-scripts` as a temporary workaround, then fix Node version and reinstall.

### IBM SDK Integration
- ibm-watson v8.x for STT/TTS/NLU
- @ibm-cloud/watsonx-ai for Granite models
- @ibm-cloud/watsonx-orchestrate for agent orchestration
- **Important**: Granite 3.0 Guardian (8B) for translation, Granite 3.0 (34B) for suggestions

## API Endpoints (Non-Standard Patterns)

### Audio Streaming
- `POST /api/audio/stream` - Accepts chunked audio, NOT full file upload
- Audio processed in real-time chunks, transcription via WebSocket

### Suggestion Generation
- `POST /api/suggestions/generate` - Returns 3 suggestions (always exactly 3)
- Each suggestion includes: text, type, tone, reasoning, AND audio URL
- Response time target: <3 seconds including voice synthesis

### Context Management
- `POST /api/context/update` - Upsert pattern, NOT separate create/update endpoints
- Context is project-scoped, NOT session-scoped

## Database Schema Gotchas

### Learned Phrases
- `frequency` threshold of 3+ triggers auto-categorization
- `context` field stores JSON, NOT relational data
- Phrase variations use similarity_score (0.0-1.0) for fuzzy matching

### Voice Synthesis Cache
- `text_hash` prevents re-synthesis of identical text
- Cache invalidated when voice profile updates
- **Important**: Cache is per voice_profile_id, NOT global

### Style Metrics
- Stored per-session for historical analysis
- `metric_name` is free-form string (no enum constraint)
- Used for ML training, NOT real-time decisions

## Development Workflow with IBM Bob

### Phase-Based Approach
1. **Setup**: Monorepo structure, TypeScript configs, Electron + React + Vite
2. **Frontend**: React components, audio capture, WebSocket client, Zustand stores
3. **Backend**: Express services, SQLite + Drizzle, IBM SDK integration
4. **Agents**: watsonx Orchestrate configuration, prompt engineering
5. **Testing**: Unit tests (Vitest), integration tests, E2E tests

### Bob IDE Usage Patterns
- Use `/init` for project structure
- Use `/code` for component generation with TypeScript types
- Document all IBM Bob sessions for hackathon evaluation
- Generate tests alongside implementation code

## Testing Strategy

### Unit Tests
- Framework: Vitest (NOT Jest)
- Location: Co-located with source files (NOT separate test directory)
- Pattern: `*.test.ts` or `*.spec.ts`

### Integration Tests
- Test agent orchestration flows end-to-end
- Mock IBM Cloud services (use test credentials)
- Validate database transactions across services

### E2E Tests
- Test full user flows: audio capture → transcription → suggestion → voice synthesis
- Requires test audio samples in `test/fixtures/audio/`

## Privacy & Security

### Data Locality
- All user data stored locally in SQLite (NOT cloud storage)
- Voice samples never leave user's machine except for IBM TTS training
- Transcriptions stored locally, only sent to IBM for processing

### API Keys
- IBM Cloud credentials in environment variables (NOT hardcoded)
- Separate credentials for dev/staging/prod
- Rotate keys after hackathon demo

## Performance Targets

- Transcription latency: <500ms from audio chunk to text
- Suggestion generation: <3s including voice synthesis
- Voice synthesis: <2s per suggestion
- UI responsiveness: 60fps, no blocking operations on main thread

## Hackathon-Specific Notes

- **2 days planning** (architectural design + technical planning)
- **3-4 days implementation** (post-planning)
- All IBM Bob IDE sessions must be documented and exported
- Focus on demonstrating IBM technologies (watsonx.ai, watsonx Orchestrate, STT, TTS, NLU)
- Success metric: Enable non-native speakers to participate effectively in English meetings