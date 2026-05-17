# Ask Mode Rules (Non-Obvious Only)

## Project Documentation Context

### Architecture Document
- ARCHITECTURE.md contains complete C4 model diagrams and technical specifications
- Document is planning-phase only - no code implementation exists yet
- All technical decisions are documented but not yet implemented

### Multi-Database Design
- 6 separate SQLite databases instead of single database
- Rationale documented: privacy isolation, independent backup, performance optimization
- Cross-database queries NOT supported by design (must aggregate in application layer)

### Agent Orchestration Flow
- Sequential execution pattern (NOT parallel): Context → Style → Phrases → Suggestion → Quality
- Each agent depends on previous outputs - documented in Level 3 Component Diagram
- PromptBuilder is aggregation point before Suggestion Agent

### Voice Cloning Process
- Two-phase process: Training (one-time, 5-10 min samples) + Synthesis (per suggestion)
- Uses IBM Watson TTS Custom Voice Model with SSML
- All suggestions MUST include synthesized audio (architectural requirement)

### Style Learning System
- Continuous learning from every user intervention (not batch processing)
- Tracks 8+ style dimensions: tone, formality, vocabulary, rhythm, pauses, expressions, argumentation, patterns
- Async updates (don't block suggestion generation)
- Minimum 3 occurrences for auto-categorization

### Technology Stack Choices
- Zustand over Redux (state management)
- TanStack Query over SWR (data fetching)
- Drizzle ORM over Prisma (database)
- Vitest over Jest (testing)

### Hackathon Context
- 2 days planning + 3-4 days implementation
- All IBM Bob IDE sessions must be documented
- Focus on demonstrating IBM technologies: watsonx.ai, watsonx Orchestrate, STT, TTS, NLU
- Target: Enable non-native English speakers in corporate meetings

### Performance Targets
- Transcription: <500ms latency
- Suggestion generation: <3s (including voice synthesis)
- Voice synthesis: <2s per suggestion
- UI: 60fps, no main thread blocking

### Privacy Design
- All data stored locally in SQLite (NOT cloud)
- Voice samples never leave machine except for IBM TTS training
- Transcriptions stored locally, only sent to IBM for processing