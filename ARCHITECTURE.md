# Dana Whisper Architecture - C4 Model

## Executive Summary

Dana Whisper is a real-time AI assistant for senior professionals who are non-native English speakers and participate in corporate meetings. The architecture is designed to meet the requirements of the IBM Bob Hackathon, maximizing the use of IBM Bob IDE, watsonx.ai, and watsonx Orchestrate.

### Alignment with the Hackathon

**Theme**: "Turn idea into impact faster"

**Solution**: Dana Whisper accelerates the effective participation of senior professionals in English-language meetings, removing the language barrier as an obstacle to expressing their real expertise.

**Use of IBM Bob**:
- Full application development using Bob IDE
- Code, test, and documentation generation
- Component refactoring and optimization
- All sessions documented for evaluation

**IBM Technologies**:
- **watsonx.ai**: Granite models for transcription, translation, and suggestion generation
- **watsonx Orchestrate**: Agent orchestration for context, learning, and personalization
- **IBM Speech-to-Text**: Real-time transcription
- **IBM Text-to-Speech**: Personalized speech synthesis with user voice cloning
- **IBM Natural Language Understanding**: Context and sentiment analysis

---

## Level 1: System Context Diagram

### Mermaid Diagram

```mermaid
graph TB
    User[👤 Dana Mardones<br/>Senior PM<br/>B2 English]

    DanaWhisper[🎯 Dana Whisper<br/>AI Meeting Assistant]

    MeetingPlatform[💻 Meeting Platform<br/>Teams/Zoom/Meet]

    WatsonxAI[🤖 IBM watsonx.ai<br/>Granite Models]

    WatsonxOrch[🔄 IBM watsonx Orchestrate<br/>Multi-Agent System]

    SpeechToText[🎤 IBM Speech-to-Text<br/>Transcription]

    TextToSpeech[🔊 IBM Text-to-Speech<br/>Cloned Voice]

    NLU[🧠 IBM NLU<br/>Context Analysis]

    KnowledgeBase[📚 Knowledge Base<br/>Project + Typical Phrases]

    User -->|Participates in meeting| MeetingPlatform
    User -->|Views suggestions and transcription| DanaWhisper

    MeetingPlatform -->|Real-time audio| DanaWhisper

    DanaWhisper -->|Audio stream| SpeechToText
    DanaWhisper -->|Text for analysis| NLU
    DanaWhisper -->|Context query| KnowledgeBase
    DanaWhisper -->|Prompts for suggestions| WatsonxAI
    DanaWhisper -->|Agent orchestration| WatsonxOrch
    DanaWhisper -->|Text for synthesis| TextToSpeech

    SpeechToText -->|Transcription| DanaWhisper
    NLU -->|Context and entities| DanaWhisper
    KnowledgeBase -->|Project context + phrases| DanaWhisper
    WatsonxAI -->|English suggestions| DanaWhisper
    WatsonxOrch -->|Contextualized responses| DanaWhisper
    TextToSpeech -->|Audio with cloned voice| DanaWhisper

    style DanaWhisper fill:#1f77b4,stroke:#333,stroke-width:4px,color:#fff
    style User fill:#2ca02c,stroke:#333,stroke-width:2px,color:#fff
    style WatsonxAI fill:#ff7f0e,stroke:#333,stroke-width:2px,color:#fff
    style WatsonxOrch fill:#d62728,stroke:#333,stroke-width:2px,color:#fff
```

### Context Description

**Main System**: Dana Whisper

**Users**:
- **Senior Professionals**: PMs, technical leaders, managers with 10+ years of experience
- **English level**: B1-B2
- **Context**: International corporate meetings

**External Systems**:

1. **Meeting Platforms** (Teams, Zoom, Google Meet)
   - Real-time audio source
   - Does not require visible integration (bot)
   - Discreet capture of system audio

2. **IBM watsonx.ai**
   - Granite 3.0 models for text generation
   - Contextual Spanish-English translation
   - Professional suggestion generation
   - Adaptation to seniority level

3. **IBM watsonx Orchestrate**
   - Orchestration of multiple specialized agents
   - Context Agent: Maintains project information
   - Style Agent: Learns user preferences
   - Suggestion Agent: Generates response alternatives
   - Preparation Agent: Processes pre-meeting information

4. **IBM Speech-to-Text**
   - Real-time transcription
   - Support for multiple accents
   - Speaker identification

5. **IBM Text-to-Speech**
   - Personalized speech synthesis
   - User voice cloning from audio samples
   - Audio generation for all suggestions
   - Support for multiple languages

6. **IBM Natural Language Understanding**
   - Entity extraction (names, dates, projects)
   - Sentiment analysis
   - Detection of key topics
   - Identification of decisions and actions

7. **Knowledge Base (Hybrid)**
   - Predefined base of typical meeting phrases (greetings, questions, proposals, etc.)
   - Automatic learning of the user's frequent phrases
   - Project-specific context associated with the meeting
   - Automatic categorization of conversational patterns

**Main Flow**:
1. User participates in a meeting on a standard platform
2. Dana Whisper discreetly captures audio
3. Audio is transcribed in real time
4. Transcription is analyzed using the project knowledge base and typical phrases
5. System learns the user's conversational style in real time
6. User sees transcription and can request suggestions
7. System generates multiple contextualized alternatives in the user's style
8. Suggestions are synthesized using the user's cloned voice
9. User listens to and selects the preferred suggestion

---

## Level 2: Container Diagram

### Mermaid Diagram

```mermaid
graph TB
    subgraph "Client - Desktop Application"
        ElectronApp[⚡ Electron App<br/>TypeScript + React]
        AudioCapture[🎤 Audio Capture Module<br/>Node.js Native]
        UILayer[🖥️ UI Layer<br/>React + TailwindCSS]
    end

    subgraph "Backend - Core Services"
        APIGateway[🚪 API Gateway<br/>Node.js + Express]
        TranscriptionService[📝 Transcription Service<br/>Node.js]
        TranslationService[🌐 Translation Service<br/>Node.js]
        SuggestionService[💡 Suggestion Service<br/>Node.js]
        ContextService[📚 Context Service<br/>Node.js]
        PhrasesService[💬 Phrases Service<br/>Node.js]
        VoiceService[🔊 Voice Cloning Service<br/>Node.js]
        StyleLearningService[🎨 Style Learning Service<br/>Node.js]
    end

    subgraph "Data Layer"
        SessionDB[(🗄️ Session DB<br/>SQLite)]
        ContextDB[(📦 Context DB<br/>SQLite)]
        UserPrefsDB[(⚙️ User Prefs<br/>SQLite)]
        PhrasesDB[(💬 Phrases DB<br/>SQLite)]
        VoiceProfileDB[(🎤 Voice Profile<br/>SQLite)]
        StyleProfileDB[(🎨 Style Profile<br/>SQLite)]
    end

    subgraph "IBM Cloud Services"
        STT[🎤 Speech-to-Text]
        TTS[🔊 Text-to-Speech]
        NLU[🧠 NLU]
        WatsonxAI[🤖 watsonx.ai<br/>Granite 3.0]
        WatsonxOrch[🔄 watsonx Orchestrate]
    end

    ElectronApp --> AudioCapture
    ElectronApp --> UILayer

    AudioCapture -->|Audio Stream| APIGateway
    UILayer -->|User Actions| APIGateway

    APIGateway --> TranscriptionService
    APIGateway --> TranslationService
    APIGateway --> SuggestionService
    APIGateway --> ContextService
    APIGateway --> PhrasesService
    APIGateway --> VoiceService
    APIGateway --> StyleLearningService

    TranscriptionService -->|Audio| STT
    TranscriptionService -->|Text| NLU
    TranscriptionService -->|Text| PhrasesService
    TranscriptionService -->|Text| StyleLearningService

    TranslationService -->|Prompts| WatsonxAI

    SuggestionService -->|Prompts| WatsonxAI
    SuggestionService -->|Agent Orchestration| WatsonxOrch
    SuggestionService -->|Phrase query| PhrasesService
    SuggestionService -->|Style query| StyleLearningService
    SuggestionService -->|Text for voice| VoiceService

    ContextService --> ContextDB
    ContextService --> UserPrefsDB

    PhrasesService --> PhrasesDB
    PhrasesService --> ContextDB

    VoiceService -->|Synthesis| TTS
    VoiceService --> VoiceProfileDB

    StyleLearningService --> StyleProfileDB
    StyleLearningService -->|Analysis| WatsonxAI

    TranscriptionService --> SessionDB

    APIGateway -->|Real-time Updates| UILayer

    style ElectronApp fill:#1f77b4,stroke:#333,stroke-width:3px,color:#fff
    style APIGateway fill:#ff7f0e,stroke:#333,stroke-width:3px,color:#fff
    style WatsonxAI fill:#2ca02c,stroke:#333,stroke-width:2px,color:#fff
    style WatsonxOrch fill:#d62728,stroke:#333,stroke-width:2px,color:#fff
```

### Container Description

#### 1. Desktop Application (Electron)

**Technology**: Electron + TypeScript + React + TailwindCSS

**Responsibilities**:
- Discreet and non-intrusive user interface
- Capture system audio without appearing as a participant
- Real-time transcription display
- Response suggestion presentation
- Pre-meeting context management
- User preference configuration

**Key Components**:

1. **Audio Capture Module**
   - Captures operating system audio
   - Processes audio in chunks
   - Sends stream to the backend
   - Technology: Node.js Native Addons

2. **UI Layer**
   - Real-time transcription view
   - Suggestions panel
   - Context configuration
   - Meeting history
   - Technology: React + TailwindCSS + shadcn/ui

**Characteristics**:
- Always-visible window (optional always-on-top)
- Compact and expanded mode
- Keyboard shortcuts to request suggestions
- Discreet notifications

#### 2. API Gateway

**Technology**: Node.js + Express + WebSocket

**Responsibilities**:
- Single entry point for all services
- WebSocket connection management for real time
- Authentication and authorization
- Rate limiting and throttling
- Routing to specialized services

**Main Endpoints**:
- `POST /api/audio/stream` - Audio stream
- `GET /api/transcription/live` - WebSocket for transcription
- `POST /api/suggestions/generate` - Generate suggestions
- `POST /api/context/update` - Update context
- `GET /api/session/history` - Session history

#### 3. Backend Services

**Transcription Service**:
- Processes audio stream
- Integrates with IBM Speech-to-Text
- Stores transcriptions in SessionDB
- Sends real-time updates via WebSocket

**Translation Service**:
- Translates transcription English → Spanish
- Uses watsonx.ai Granite 3.0 Guardian (8B)
- Explains idiomatic expressions
- Maintains terminological consistency

**Suggestion Service**:
- Generates response suggestions
- Orchestrates multiple agents via watsonx Orchestrate
- Uses watsonx.ai Granite 3.0 (34B)
- Considers context, style, and project

**Context Service**:
- Manages project information
- Stores pre-meeting context
- Maintains user preferences
- Provides project-specific context to other services

**Phrases Service**:
- Manages the predefined base of typical phrases (greetings, questions, proposals, agreements, etc.)
- Automatically learns the user's frequent phrases
- Categorizes conversational patterns
- Provides relevant contextual phrases for suggestion generation
- Uses watsonx.ai for analysis and categorization of new phrases

**Voice Cloning Service**:
- Manages the user's voice profile
- Processes audio samples for training
- Integrates with IBM Watson Text-to-Speech for personalization
- Synthesizes audio with the user's cloned voice
- Generates audio for all suggestions

**Style Learning Service**:
- Analyzes the user's conversational style in real time
- Captures metrics: tone, formality, length, vocabulary, rhythm, pauses
- Identifies favorite idiomatic expressions
- Detects argumentation structure (deductive vs. inductive)
- Learns opening and closing patterns for interventions
- Uses watsonx.ai for deep analysis of style
- Continuously updates the style profile

#### 4. Databases (SQLite)

**Session DB**: Meeting transcriptions and sessions  
**Context DB**: Project information and context  
**User Preferences DB**: User settings and preferences  
**Phrases DB**: Predefined and learned typical phrases  
**Voice Profile DB**: Audio samples and cloned voice configuration  
**Style Profile DB**: Metrics and conversational style patterns of the user

**SQLite Justification**:
- Local desktop application
- Does not require a database server
- Excellent performance for local queries
- Easy backup and portability
- Privacy: data remains on the user's machine

---

## Level 3: Component Diagram (Suggestion Service)

### Mermaid Diagram

```mermaid
graph TB
    subgraph "Suggestion Service - Internal Components"
        RequestHandler[📥 Request Handler]
        ContextAggregator[🔗 Context Aggregator]

        subgraph "Agent Orchestration Layer"
            ContextAgent[📚 Context Agent]
            StyleAgent[🎨 Style Agent]
            PhrasesAgent[💬 Phrases Agent]
            SuggestionAgent[💡 Suggestion Agent]
            QualityAgent[✅ Quality Agent]
        end

        PromptBuilder[📝 Prompt Builder]
        ResponseFormatter[📤 Response Formatter]
        VoiceSynthesizer[🔊 Voice Synthesizer]
        FeedbackCollector[📊 Feedback Collector]
    end

    subgraph "External Dependencies"
        WatsonxAI[🤖 watsonx.ai API]
        WatsonxOrch[🔄 watsonx Orchestrate]
        TextToSpeech[🔊 IBM TTS API]
        ContextDB[(📦 Context DB)]
        PhrasesDB[(💬 Phrases DB)]
        StyleProfileDB[(🎨 Style Profile DB)]
        VoiceProfileDB[(🎤 Voice Profile DB)]
    end

    RequestHandler --> ContextAggregator

    ContextAggregator --> ContextDB
    ContextAggregator --> PhrasesDB
    ContextAggregator --> StyleProfileDB

    ContextAggregator --> ContextAgent
    ContextAggregator --> StyleAgent
    ContextAggregator --> PhrasesAgent

    ContextAgent --> WatsonxOrch
    StyleAgent --> WatsonxOrch
    PhrasesAgent --> WatsonxOrch

    ContextAgent --> PromptBuilder
    StyleAgent --> PromptBuilder
    PhrasesAgent --> PromptBuilder

    PromptBuilder --> SuggestionAgent
    SuggestionAgent --> WatsonxAI

    SuggestionAgent --> QualityAgent
    QualityAgent --> WatsonxAI

    QualityAgent --> ResponseFormatter
    ResponseFormatter --> VoiceSynthesizer

    VoiceSynthesizer --> VoiceProfileDB
    VoiceSynthesizer --> TextToSpeech

    VoiceSynthesizer --> RequestHandler
    RequestHandler --> FeedbackCollector
    FeedbackCollector --> StyleProfileDB

    style SuggestionAgent fill:#1f77b4,stroke:#333,stroke-width:3px,color:#fff
    style WatsonxAI fill:#2ca02c,stroke:#333,stroke-width:2px,color:#fff
    style WatsonxOrch fill:#d62728,stroke:#333,stroke-width:2px,color:#fff
```

### Key Component Description

#### Context Agent (watsonx Orchestrate)

**Responsibility**: Analyze and enrich the conversation context

**Tools**:
- `extract_entities`: Extracts names, dates, projects, decisions
- `identify_topics`: Identifies main topics
- `detect_decisions`: Detects decisions under discussion
- `find_blockers`: Identifies blockers or risks

**Output**:
```json
{
  "entities": {
    "people": ["John", "Sarah"],
    "projects": ["Project Phoenix"],
    "dates": ["next Friday"],
    "decisions": ["approve budget"]
  },
  "topics": ["budget planning", "resource allocation"],
  "blockers": ["pending approval from finance"],
  "sentiment": "neutral"
}
```

#### Style Agent (watsonx Orchestrate)

**Responsibility**: Adapt suggestion style to the user and learn their conversational style

**Extended Style Parameters**:
```json
{
  "preferredLength": "concise",
  "formalityLevel": 4,
  "directness": 3,
  "questionFrequency": 0.4,
  "vocabularyLevel": "professional",
  "speechRhythm": {
    "wordsPerMinute": 145,
    "pauseFrequency": "moderate",
    "pauseDuration": "short"
  },
  "idiomaticExpressions": [
    "let's circle back",
    "touch base",
    "move the needle"
  ],
  "argumentationStyle": "deductive",
  "openingPatterns": ["I think", "In my experience"],
  "closingPatterns": ["Does that make sense?", "What do you think?"]
}
```

**Continuous Learning**:
- Analyzes every user intervention in real time
- Detects patterns in tone, vocabulary, and structure
- Identifies favorite idiomatic expressions
- Learns speech rhythm and use of pauses
- Automatically adjusts the style profile
- Uses watsonx.ai for deep analysis of conversational patterns

#### Phrases Agent (watsonx Orchestrate)

**Responsibility**: Provide contextual typical phrases to enrich suggestions

**Predefined Phrase Categories**:
- **Greetings**: "Good morning everyone", "Thanks for joining"
- **Questions**: "Could you clarify...", "What's your take on..."
- **Proposals**: "I suggest we...", "How about we..."
- **Agreements**: "I agree with that", "That makes sense"
- **Disagreements**: "I see it differently", "I have some concerns about..."
- **Closing**: "Let's wrap up", "Any final thoughts?"

**Tools**:
- `find_relevant_phrases`: Searches for typical phrases relevant to the context
- `learn_new_phrase`: Learns and categorizes new user phrases
- `suggest_phrase_variations`: Generates variations of learned phrases

**Automatic Learning**:
- Detects frequent user phrases (threshold: 3+ uses)
- Automatically categorizes them using watsonx.ai
- Associates phrases with project-specific contexts
- Suggests similar phrases in comparable situations

**Output**:
```json
{
  "relevantPhrases": [
    {
      "text": "Let's align on this before moving forward",
      "category": "proposal",
      "frequency": 12,
      "lastUsed": "2024-01-15",
      "context": "decision-making"
    }
  ]
}
```

#### Suggestion Agent (watsonx.ai Granite 3.0 34B)

**Responsibility**: Generate multiple response alternatives

**Model Parameters**:
- Temperature: 0.7
- Max tokens: 500
- Top-p: 0.9
- Frequency penalty: 0.3

**Output**:
```json
{
  "suggestions": [
    {
      "text": "Could you clarify the timeline for the budget approval?",
      "type": "question",
      "tone": "formal",
      "reasoning": "Seeks clarification on a critical blocker"
    },
    {
      "text": "Based on our project roadmap, we need this approval by Friday to stay on track.",
      "type": "statement",
      "tone": "neutral",
      "reasoning": "States a position with project context"
    },
    {
      "text": "I propose we schedule a quick sync with finance tomorrow to expedite this.",
      "type": "proposal",
      "tone": "neutral",
      "reasoning": "Offers an actionable next step"
    }
  ]
}
```

#### Quality Agent (watsonx.ai)

**Responsibility**: Validate and improve suggestion quality

**Validations**:
1. Grammar and syntax (score 1-10)
2. Professionalism (score 1-10)
3. Clarity (score 1-10)
4. Context relevance (score 1-10)

**Criterion**: If any score is < 7, improve the suggestion

#### Voice Synthesizer

**Responsibility**: Generate audio with the user's cloned voice for all suggestions

**Voice Cloning Process**:
1. **Training Phase** (first time):
   - Captures 5-10 minutes of user audio samples
   - Processes and cleans samples (removes noise, normalizes volume)
   - Sends samples to IBM Watson Text-to-Speech for personalization
   - Creates personalized voice profile
   - Stores configuration in Voice Profile DB

2. **Synthesis Phase** (each suggestion):
   - Receives suggestion text
   - Loads the user's voice profile
   - Applies rhythm and pause parameters from the Style Profile
   - Generates audio using IBM Watson TTS with personalized voice
   - Returns audio in MP3/WAV format

**Synthesis Parameters**:
```json
{
  "voiceProfileId": "user_123_voice",
  "rate": "medium",
  "pitch": "default",
  "volume": "medium",
  "emphasis": {
    "keywords": ["important", "critical", "urgent"],
    "level": "moderate"
  }
}
```

**Integration with IBM Watson TTS**:
- Uses Custom Voice Model for personalization
- Applies SSML (Speech Synthesis Markup Language) for fine-grained control
- Supports multiple languages (English, Spanish)
- Optimizes for low latency (<2 seconds)

**Output**:
```json
{
  "audioUrl": "/audio/suggestion_123.mp3",
  "duration": 4.5,
  "format": "mp3",
  "sampleRate": 22050,
  "voiceProfile": "user_123_voice"
}
```

---

## Detailed Technical Specification

### Technology Stack

#### Frontend (Electron App)

**Core**:
- Electron v28.x
- TypeScript v5.3+
- React v18.2+
- Vite v5.x

**UI/UX**:
- TailwindCSS v3.4+
- shadcn/ui
- Framer Motion
- React Hot Toast

**State**:
- Zustand (state management)
- TanStack Query (data fetching)
- Zod (validation)

**Audio**:
- Web Audio API

#### Backend (Node.js Services)

**Core**:
- Node.js v20.x LTS
- TypeScript v5.3+
- Express v4.18+
- Socket.io v4.6+

**IBM SDKs**:
- ibm-watson v8.x
- @ibm-cloud/watsonx-ai
- @ibm-cloud/watsonx-orchestrate

**Database**:
- better-sqlite3 v9.x
- Drizzle ORM v0.29+

### Data Architecture

#### Database Schema

**Session DB**:
```sql
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  start_time DATETIME NOT NULL,
  end_time DATETIME,
  platform TEXT,
  project_id TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE transcriptions (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  speaker_id TEXT,
  text TEXT NOT NULL,
  timestamp DATETIME NOT NULL,
  confidence REAL,
  language TEXT DEFAULT 'en',
  FOREIGN KEY (session_id) REFERENCES sessions(id)
);

CREATE TABLE translations (
  id TEXT PRIMARY KEY,
  transcription_id TEXT NOT NULL,
  text TEXT NOT NULL,
  language TEXT DEFAULT 'es',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (transcription_id) REFERENCES transcriptions(id)
);
```

**Context DB**:
```sql
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  client TEXT,
  description TEXT,
  status TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE project_context (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  type TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

CREATE TABLE entities (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  type TEXT NOT NULL,
  value TEXT NOT NULL,
  context TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES sessions(id)
);
```

**User Preferences DB**:
```sql
CREATE TABLE user_profile (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT,
  english_level TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE suggestion_history (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  suggestion_text TEXT NOT NULL,
  suggestion_type TEXT,
  was_modified BOOLEAN DEFAULT FALSE,
  was_used BOOLEAN DEFAULT FALSE,
  time_to_select INTEGER,
  context TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES sessions(id)
);
```

**Phrases DB**:
```sql
CREATE TABLE predefined_phrases (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  text TEXT NOT NULL,
  language TEXT DEFAULT 'en',
  context_tags TEXT,
  usage_count INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE learned_phrases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  text TEXT NOT NULL,
  category TEXT,
  frequency INTEGER DEFAULT 1,
  last_used DATETIME,
  context TEXT,
  project_id TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profile(user_id),
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

CREATE TABLE phrase_variations (
  id TEXT PRIMARY KEY,
  base_phrase_id TEXT NOT NULL,
  variation_text TEXT NOT NULL,
  similarity_score REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (base_phrase_id) REFERENCES learned_phrases(id)
);
```

**Voice Profile DB**:
```sql
CREATE TABLE voice_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  profile_name TEXT,
  watson_model_id TEXT,
  sample_count INTEGER DEFAULT 0,
  training_status TEXT DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profile(user_id)
);

CREATE TABLE voice_samples (
  id TEXT PRIMARY KEY,
  voice_profile_id TEXT NOT NULL,
  audio_path TEXT NOT NULL,
  duration REAL,
  quality_score REAL,
  transcription TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (voice_profile_id) REFERENCES voice_profiles(id)
);

CREATE TABLE synthesis_cache (
  id TEXT PRIMARY KEY,
  text_hash TEXT NOT NULL,
  voice_profile_id TEXT NOT NULL,
  audio_path TEXT NOT NULL,
  duration REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (voice_profile_id) REFERENCES voice_profiles(id)
);
```

**Style Profile DB**:
```sql
CREATE TABLE style_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  preferred_length TEXT,
  formality_level INTEGER,
  directness INTEGER,
  vocabulary_level TEXT,
  words_per_minute INTEGER,
  pause_frequency TEXT,
  pause_duration TEXT,
  argumentation_style TEXT,
  question_frequency REAL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profile(user_id)
);

CREATE TABLE idiomatic_expressions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expression TEXT NOT NULL,
  frequency INTEGER DEFAULT 1,
  last_used DATETIME,
  context TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profile(user_id)
);

CREATE TABLE conversation_patterns (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  pattern_type TEXT NOT NULL,
  pattern_text TEXT NOT NULL,
  frequency INTEGER DEFAULT 1,
  last_used DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profile(user_id)
);

CREATE TABLE style_metrics (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  metric_name TEXT NOT NULL,
  metric_value REAL NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profile(user_id),
  FOREIGN KEY (session_id) REFERENCES sessions(id)
);
```

### Main Data Flows

#### Flow 1: Real-Time Transcription and Analysis

```mermaid
sequenceDiagram
    participant User
    participant ElectronApp
    participant AudioCapture
    participant APIGateway
    participant TranscriptionService
    participant PhrasesService
    participant StyleLearningService
    participant SpeechToText
    participant ContextDB
    participant PhrasesDB
    participant StyleProfileDB
    participant SessionDB

    User->>ElectronApp: Starts meeting
    ElectronApp->>AudioCapture: Start capture

    loop Every 2 seconds
        AudioCapture->>APIGateway: Audio stream
        APIGateway->>TranscriptionService: Process audio
        TranscriptionService->>SpeechToText: Transcribe
        SpeechToText-->>TranscriptionService: Text + confidence

        TranscriptionService->>SessionDB: Save transcription

        par Parallel analysis
            TranscriptionService->>PhrasesService: Analyze phrases
            PhrasesService->>ContextDB: Query project context
            PhrasesService->>PhrasesDB: Search typical phrases
            PhrasesDB-->>PhrasesService: Relevant phrases
            PhrasesService-->>TranscriptionService: Phrase analysis
        and
            TranscriptionService->>StyleLearningService: Analyze style
            StyleLearningService->>StyleProfileDB: Update metrics
            StyleLearningService-->>TranscriptionService: Style metrics
        end

        TranscriptionService-->>APIGateway: Text + analysis
        APIGateway-->>ElectronApp: WebSocket update
        ElectronApp-->>User: Display enriched transcription
    end
```

#### Flow 2: Suggestion Generation with Cloned Voice

```mermaid
sequenceDiagram
    participant User
    participant ElectronApp
    participant APIGateway
    participant SuggestionService
    participant ContextAgent
    participant StyleAgent
    participant PhrasesAgent
    participant SuggestionAgent
    participant QualityAgent
    participant VoiceSynthesizer
    participant WatsonxAI
    participant TextToSpeech
    participant ContextDB
    participant PhrasesDB
    participant StyleProfileDB
    participant VoiceProfileDB

    User->>ElectronApp: Requests suggestions (Ctrl+Space)
    ElectronApp->>APIGateway: POST /api/suggestions/generate
    APIGateway->>SuggestionService: Process request

    par Context aggregation
        SuggestionService->>ContextAgent: Analyze conversation
        ContextAgent->>ContextDB: Query project
        ContextAgent-->>SuggestionService: Project context
    and
        SuggestionService->>StyleAgent: Get style profile
        StyleAgent->>StyleProfileDB: Load profile
        StyleAgent-->>SuggestionService: Complete style profile
    and
        SuggestionService->>PhrasesAgent: Search relevant phrases
        PhrasesAgent->>PhrasesDB: Query phrases
        PhrasesAgent-->>SuggestionService: Contextual typical phrases
    end

    SuggestionService->>SuggestionAgent: Generate suggestions
    SuggestionAgent->>WatsonxAI: Prompt + context + style + phrases
    WatsonxAI-->>SuggestionAgent: 3 suggestions

    SuggestionAgent->>QualityAgent: Validate suggestions
    QualityAgent->>WatsonxAI: Review quality
    WatsonxAI-->>QualityAgent: Improved suggestions

    QualityAgent->>VoiceSynthesizer: Synthesize audio
    VoiceSynthesizer->>VoiceProfileDB: Load voice profile
    VoiceSynthesizer->>TextToSpeech: Generate audio with cloned voice
    TextToSpeech-->>VoiceSynthesizer: MP3 audio

    VoiceSynthesizer-->>SuggestionService: Suggestions + audio
    SuggestionService-->>APIGateway: Complete response
    APIGateway-->>ElectronApp: JSON with suggestions + audio
    ElectronApp-->>User: Display and play 3 alternatives
```

#### Flow 3: Cloned Voice Training (First Time)

```mermaid
sequenceDiagram
    participant User
    participant ElectronApp
    participant APIGateway
    participant VoiceService
    participant TextToSpeech
    participant VoiceProfileDB

    User->>ElectronApp: Starts voice setup
    ElectronApp-->>User: Requests sample recording

    loop 5-10 samples
        User->>ElectronApp: Records audio sample
        ElectronApp->>APIGateway: Sends sample
        APIGateway->>VoiceService: Process sample
        VoiceService->>VoiceService: Clean and normalize audio
        VoiceService->>VoiceProfileDB: Save sample
        VoiceService-->>APIGateway: Processed sample
        APIGateway-->>ElectronApp: Confirmation
        ElectronApp-->>User: Progress (X/10)
    end

    ElectronApp->>APIGateway: Start training
    APIGateway->>VoiceService: Train model
    VoiceService->>TextToSpeech: Create Custom Voice Model
    TextToSpeech-->>VoiceService: Model ID
    VoiceService->>VoiceProfileDB: Save configuration
    VoiceService-->>APIGateway: Training complete
    APIGateway-->>ElectronApp: Voice profile ready
    ElectronApp-->>User: Cloned voice configured
```

---

## IBM Bob IDE Usage Strategy

### Objective

Maximize the use of IBM Bob IDE to demonstrate its value in the development of Dana Whisper, complying with the hackathon requirements.

### Development Phases with Bob

#### Phase 1: Initial Project Setup

**Tasks with Bob**:
1. Create monorepo project structure
2. Configure TypeScript, ESLint, Prettier
3. Configure Electron with React and Vite
4. Configure backend services with Express
5. Configure SQLite databases with Drizzle ORM

**Bob Commands**:
```
/init - Create initial project structure
/code - Generate TypeScript and build tools configuration
/code - Create base folder and file structure
```

**Documentation**:
- Export initial setup session
- Capture architecture decisions

#### Phase 2: Frontend Development (Electron App)

**Tasks with Bob**:
1. Create React components for UI
2. Implement Audio Capture Module
3. Configure WebSocket client
4. Implement state management with Zustand
5. Create transcription display components
6. Implement suggestions panel
7. Create pre-meeting context form

**Use of Bob**:
- Generate React components with TypeScript
- Create custom hooks
- Implement audio capture logic
- Generate unit tests for components

**Example Prompt**:
```
Create a React component for displaying real-time transcription with the following requirements:
- Show speaker identification
- Display timestamps
- Highlight current speaker
- Auto-scroll to latest message
- Support translation toggle (English/Spanish)
- Use TailwindCSS for styling
- Include TypeScript types
```

#### Phase 3: Backend Development

**Tasks with Bob**:
1. Implement API Gateway with Express
2. Create Transcription Service
3. Create Translation Service
4. Create Suggestion Service
5. Create Context Service
6. Implement integration with IBM Cloud Services

**Use of Bob**:
- Generate services with clean architecture
- Create authentication middleware
- Implement error handling
- Generate integration tests

**Example Prompt**:
```
Create a Suggestion Service in Node.js with TypeScript that:
- Receives transcription context
- Aggregates project context from database
- Calls watsonx Orchestrate agents
- Generates 3 response suggestions
- Returns formatted JSON response
- Includes error handling and logging
- Has comprehensive unit tests
```

#### Phase 4: Integration with IBM Cloud Services

**Tasks with Bob**:
1. Configure IBM Speech-to-Text SDK
2. Configure IBM NLU SDK
3. Configure watsonx.ai SDK
4. Configure watsonx Orchestrate SDK
5. Implement credential handling
6. Create wrappers for IBM APIs

**Use of Bob**:
- Generate integration code
- Create abstractions for IBM services
- Implement retry logic and error handling
- Generate API documentation

#### Phase 5: Agent Implementation (watsonx Orchestrate)

**Tasks with Bob**:
1. Design prompts for Context Agent
2. Design prompts for Style Agent
3. Design prompts for Suggestion Agent
4. Design prompts for Quality Agent
5. Configure tools for each agent
6. Implement agent orchestration

**Use of Bob**:
- Generate agent configuration
- Create optimized prompts
- Implement orchestration logic
- Generate tests for agents

#### Phase 6: Testing and Optimization

**Tasks with Bob**:
1. Generate unit tests
2. Generate integration tests
3. Generate end-to-end tests
4. Optimize performance
5. Refactor code
6. Generate documentation

**Use of Bob**:
- Generate complete test suite
- Identify and fix bugs
- Optimize database queries
- Improve AI prompts
- Generate technical documentation

### Documentation for Evaluation

**Hackathon Requirement**: Export and upload Bob IDE task session reports

**Process**:
1. After each significant session with Bob, export the report
2. Save it in the `bob_sessions/` folder
3. Include screenshots of Bobcoins consumption
4. Document key decisions made with Bob's help

**bob_sessions/ Structure**:
```
bob_sessions/
├── 01-project-setup/
│   ├── session-report.md
│   └── bobcoin-usage.png
├── 02-frontend-development/
│   ├── session-report.md
│   └── bobcoin-usage.png
├── 03-backend-services/
│   ├── session-report.md
│   └── bobcoin-usage.png
├── 04-ibm-integration/
│   ├── session-report.md
│   └── bobcoin-usage.png
├── 05-agent-implementation/
│   ├── session-report.md
│   └── bobcoin-usage.png
└── 06-testing-optimization/
    ├── session-report.md
    └── bobcoin-usage.png
```

---

## Implementation Plan

### Hackathon-Adjusted Schedule (2 Days of Planning)

**IMPORTANT**: The hackathon has a time constraint, so this schedule is optimized for 2 days of intensive planning followed by agile implementation.

#### Day 1: Planning and Architectural Design

**Morning (4 hours)**:
- Review and validate the complete architecture with the team
- Define clear priorities (MVP vs Nice-to-Have)
- Design detailed database schemas
- Create API specifications and service contracts
- Document critical data flows

**Afternoon (4 hours)**:
- Design prompts for watsonx Orchestrate agents
- Plan integration with IBM services (STT, TTS, watsonx.ai)
- Define React component structure
- Create UI/UX wireframes
- Establish testing strategy

#### Day 2: Detailed Technical Planning

**Morning (4 hours)**:
- Create detailed implementation plan by sprints
- Define specific tasks for each component
- Establish task dependencies
- Plan development environment setup
- Document key technical decisions

**Afternoon (4 hours)**:
- Prepare project structure and initial configuration
- Create setup documentation for the team
- Define IBM Bob IDE usage strategy
- Plan development sessions with Bob
- Prepare implementation checklist
- Review and adjust plan based on team feedback

#### Post-Planning: Suggested Implementation Schedule (3-4 Days)

**Day 3: Setup and Foundation**
- Configure project with Bob (structure, TypeScript, Electron)
- Implement audio capture and basic UI
- Configure SQLite databases
- Integrate IBM Speech-to-Text

**Day 4: Core Services and New Features**
- Implement API Gateway and backend services
- Create Phrases Service with predefined base
- Implement basic Style Learning Service
- Integrate watsonx.ai for analysis

**Day 5: Agents and Voice Cloning**
- Configure watsonx Orchestrate with agents
- Implement Voice Cloning Service
- Integrate personalized IBM Text-to-Speech
- Implement complete suggestion generation

**Day 6: Testing, Optimization, and Demo**
- End-to-end testing of all components
- Optimize performance and latency
- Polish UI/UX
- Prepare demo and documentation
- Export Bob sessions

### Priorities

**Must Have (MVP)** - Critical Priority:
1. Real-time transcription with IBM Speech-to-Text
2. Analysis using project knowledge base
3. Typical phrase base (predefined + basic learning)
4. Generation of 3 contextualized suggestions
5. Basic cloned voice synthesis with IBM TTS
6. Functional and discreet UI

**Should Have** - High Priority:
1. Complete learning of conversational style (tone, rhythm, pauses)
2. Multiple specialized agents (Context, Style, Phrases)
3. Complete personalized voice cloning
4. Spanish translation with explanations
5. Pre-meeting preparation with project context

**Nice to Have** - Low Priority:
1. Searchable meeting history
2. Usage analytics and improvement metrics
3. Transcription export
4. Calendar integration
5. Automatic detection of favorite idiomatic expressions

### Success Metrics

**Technical**:
- Transcription latency < 2 seconds
- Suggestion generation time < 3 seconds
- Transcription accuracy > 85%
- Suggestion relevance > 80% (manual evaluation)

**Business**:
- Increase in user intervention frequency
- Reduction in response time
- Greater perceived confidence (post-use survey)
- User satisfaction > 4/5

### Risks and Mitigations

**Risk 1**: High latency in IBM Cloud services
- **Mitigation**: Implement caching, optimize prompts, use smaller models when possible

**Risk 2**: Excessive Bobcoin consumption
- **Mitigation**: Plan sessions, split tasks across the team, use Bob strategically

**Risk 3**: Complexity of audio capture
- **Mitigation**: Use proven libraries, implement fallbacks, perform exhaustive testing

**Risk 4**: Unsatisfactory suggestion quality
- **Mitigation**: Iterate on prompts, use few-shot learning, implement Quality Agent

---

## Conclusion

This C4 architecture for Dana Whisper is designed to:

1. **Meet the hackathon requirements**: Extensive use of IBM Bob IDE, watsonx.ai, and watsonx Orchestrate
2. **Solve a real problem**: Help senior professionals participate effectively in English-language meetings
3. **Be technically solid**: Scalable, modular, and maintainable architecture
4. **Be implementable**: Realistic plan with clear priorities
5. **Demonstrate innovation**: Use of multiple specialized agents and continuous learning

The solution combines the best IBM technologies with a well-thought-out architecture to create a product that can truly "turn idea into impact faster" for non-native English-speaking professionals.