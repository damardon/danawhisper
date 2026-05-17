# Dana Whisper 🎙️

Real-time AI assistant for non-native English speakers in corporate meetings. Built with Electron, React, Node.js, and IBM Watson technologies.

## 🌟 Features

- **Real-time Transcription**: Live speech-to-text using IBM Watson STT
- **AI-Powered Suggestions**: Context-aware response suggestions using IBM watsonx.ai
- **Voice Cloning**: Personalized voice synthesis with IBM Watson TTS
- **Style Learning**: Continuous learning of user's conversational patterns
- **Multi-Agent System**: Orchestrated AI agents for context, style, and suggestions
- **Offline-First**: All data stored locally in SQLite databases

## 🏗️ Architecture

### Monorepo Structure
```
dana-whisper/
├── apps/
│   ├── desktop/          # Electron + React frontend
│   └── api-gateway/      # API Gateway (Express)
├── backend/
│   └── services/
│       ├── context/      # Context management service
│       ├── phrases/      # Learned phrases service
│       ├── transcription/# Real-time transcription (WebSocket)
│       ├── voice/        # Voice synthesis service
│       └── suggestion/   # AI suggestion generation
└── databases/            # SQLite databases (6 separate DBs)
```

### Technology Stack

**Frontend:**
- Electron 28.x
- React 18.2+
- TypeScript 5.3+
- Vite 5.x
- Zustand (state management)
- TanStack Query (data fetching)
- Tailwind CSS

**Backend:**
- Node.js 20.x LTS
- Express 4.18+
- Socket.io 4.6+ (WebSocket)
- Drizzle ORM 0.29+
- SQLite (better-sqlite3)

**IBM Technologies:**
- IBM Watson Speech to Text
- IBM Watson Text to Speech
- IBM Watson Natural Language Understanding
- IBM watsonx.ai (Granite 3.0 models)
- IBM watsonx Orchestrate

## 📋 Prerequisites

- Node.js **20.x LTS** (use [nvm](https://github.com/nvm-sh/nvm) — `.nvmrc` is included)
- pnpm **10.x** (`npm install -g pnpm@10`)
- IBM Cloud account with Watson services
- IBM watsonx.ai access

> **⚠️ Node.js version is critical.** `better-sqlite3` is a native addon that requires Node.js 20.x. Running on Node.js 21+ (e.g. v25.x) causes a C++ compilation error during `pnpm install`. Always run `nvm use` from the project root before installing dependencies or starting services.

> **⚠️ pnpm must be installed through nvm's Node, not Homebrew.** If `pnpm` was installed via Homebrew it requires Node 22+ and will crash with `ERR_UNKNOWN_BUILTIN_MODULE: node:sqlite` when run under Node 20. After switching to Node 20 with `nvm use`, install pnpm via npm so it is managed by the active nvm Node: `npm install -g pnpm@10`. Verify with `which pnpm` — the path must be inside `~/.nvm/versions/node/v20.x.x/bin/`, not `/opt/homebrew/bin/`.

## 🚀 Installation

### 1. Clone the repository
```bash
git clone <repository-url>
cd dana-whisper
```

### 2. Set up Node.js 20 with nvm
```bash
nvm install 20   # only needed once
nvm use          # reads .nvmrc — switches to Node 20
```

### 3. Install pnpm 10 **through nvm's Node**
```bash
# Run AFTER nvm use — this installs pnpm into ~/.nvm/versions/node/v20.x.x/bin/
npm install -g pnpm@10

# Confirm it resolves to nvm, NOT Homebrew
which pnpm   # must show ~/.nvm/versions/node/v20.x.x/bin/pnpm
```

> If `which pnpm` shows `/opt/homebrew/bin/pnpm`, the Homebrew pnpm will be used. It requires Node 22+ and will crash under Node 20 with `ERR_UNKNOWN_BUILTIN_MODULE: node:sqlite`. Fix: open a new terminal, run `nvm use` first, then `npm install -g pnpm@10` again.

### 4. Install dependencies
```bash
pnpm install
```

> If `pnpm install` fails with a `better-sqlite3` native build error, check two things: (1) `node --version` must be v20.x, (2) `which pnpm` must point to nvm's bin. Fix both then retry.

### 3. Configure environment variables
```bash
cp .env.example .env.local
```

Edit `.env.local` and add your IBM Cloud credentials:
- `IBM_WATSON_STT_API_KEY` - Speech to Text API key
- `IBM_WATSON_TTS_API_KEY` - Text to Speech API key
- `IBM_WATSON_NLU_API_KEY` - Natural Language Understanding API key
- `WATSONX_API_KEY` - watsonx.ai API key
- `WATSONX_PROJECT_ID` - watsonx.ai project ID
- `WATSONX_ORCHESTRATE_API_KEY` - watsonx Orchestrate API key
- `WATSONX_ORCHESTRATE_AGENT_ID` - Orchestrate agent ID
- `WATSONX_ORCHESTRATE_CRN` - IBM Cloud CRN for the Orchestrate instance
- `WATSONX_ORCHESTRATE_ADK_PYTHON` - optional path to the Python interpreter that has `ibm-watsonx-orchestrate` installed

The meeting panel now talks to Orchestrate through the ADK, so if your Python binary is not the system default, point `WATSONX_ORCHESTRATE_ADK_PYTHON` at the interpreter you used to install `ibm-watsonx-orchestrate`.

### 4. Initialize databases
```bash
# Create database directories
mkdir -p databases/{context,phrases,session,style-profile,user-prefs,voice-profile}

# Run migrations for each service
cd backend/services/context && npm run db:migrate
cd ../phrases && npm run db:migrate
cd ../voice && npm run db:migrate
cd ../suggestion && npm run db:migrate
```

## 🎯 Running the Application

### Development Mode

**Option 1: Run all services together (recommended)**
```bash
npm run dev
```

**Option 2: Run services individually**

Terminal 1 - API Gateway:
```bash
cd apps/api-gateway
npm run dev
```

Terminal 2 - Context Service:
```bash
cd backend/services/context
npm run dev
```

Terminal 3 - Phrases Service:
```bash
cd backend/services/phrases
npm run dev
```

Terminal 4 - Transcription Service:
```bash
cd backend/services/transcription
npm run dev
```

Terminal 5 - Voice Service:
```bash
cd backend/services/voice
npm run dev
```

Terminal 6 - Suggestion Service:
```bash
cd backend/services/suggestion
npm run dev
```

Terminal 7 - Desktop App:
```bash
cd apps/desktop
npm run dev
```

### Production Build

```bash
# Build all services
npm run build

# Build desktop app
cd apps/desktop
npm run build
```

## 🎮 Usage

### First-Time Setup

1. Launch the application
2. Complete voice training (5-10 minutes of audio samples)
3. Wait for voice profile creation
4. Start your first meeting session

### During a Meeting

1. Click "Start Recording" to begin transcription
2. View live transcription in the left panel
3. AI suggestions appear in the right panel
4. Click on a suggestion to hear it in your voice
5. Use "Use This Suggestion" to speak it in the meeting

### Features

- **Mute/Unmute**: Control audio input
- **Pause/Resume**: Pause transcription temporarily
- **Phrases Library**: Access learned phrases
- **End Session**: Save and close current meeting

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests for specific service
cd backend/services/context
npm test
```

## 📊 Database Schema

### Context Database
- `context_entries` - Meeting transcription entries
- `context_summaries` - Session summaries
- `context_relations` - Entry relationships

### Phrases Database
- `learned_phrases` - User's learned phrases
- `phrase_variations` - Phrase alternatives
- `phrase_usage_history` - Usage tracking
- `phrase_categories` - Phrase categorization

### Voice Profile Database
- `voice_profiles` - User voice profiles
- `synthesis_cache` - Cached audio files
- `audio_samples` - Training audio samples
- `synthesis_history` - Synthesis logs

## 🔧 Configuration

### Service Ports
- API Gateway: 3000
- Context Service: 3001
- Phrases Service: 3002
- Transcription Service: 3003
- Voice Service: 3004
- Suggestion Service: 3005

### WebSocket Connection
- URL: `http://localhost:3000/socket.io`
- Transports: WebSocket only
- Auto-reconnection enabled

## 🐛 Troubleshooting

### WebSocket Connection Issues
```bash
# Check if transcription service is running
curl http://localhost:3003/health

# Check WebSocket endpoint
curl http://localhost:3000/health
```

### Database Issues
```bash
# Reset databases (WARNING: deletes all data)
rm -rf databases/*/*.db
npm run db:migrate
```

### IBM Watson API Issues
- Verify API keys in `.env.local`
- Check service URLs match your IBM Cloud region
- Ensure services are provisioned in IBM Cloud

## 📝 Development Notes

### Adding a New Service
1. Create service directory in `backend/services/`
2. Add package.json with dependencies
3. Create database schema with Drizzle
4. Implement service logic
5. Add routes
6. Update API Gateway proxy configuration

### Code Style
- Use TypeScript strict mode
- Follow ESLint configuration
- Use Prettier for formatting
- Co-locate tests with source files

## 🤝 Contributing

This project was developed for the IBM BOB HACKATHON 2026.

## 📄 License

Private - IBM BOB HACKATHON 2026

## 🙏 Acknowledgments

- IBM Watson for AI services
- IBM watsonx.ai for Granite models
- IBM watsonx Orchestrate for agent orchestration

## 📞 Support

For issues and questions, please refer to the project documentation or contact the development team.

---

Built with ❤️ for the IBM watsonx Challenge 2026
