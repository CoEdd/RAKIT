# RAKIT — AI Virtual Health Consultation Kiosk

RAKIT is an AI-powered virtual consultation kiosk that lets a patient talk to an
on-screen 3D medical avatar ("Dr. Nana"). The avatar listens, asks structured
follow-up questions using the **SOCRATES** symptom-exploration framework,
summarises the findings, and helps the patient book a follow-up appointment via
a QR code.

The app is a [Next.js 14](https://nextjs.org) application and lives in the
[`ai-teach/`](ai-teach/) directory.

## Features

- 🗣️ **Voice-first conversation** — speech-to-text, LLM reasoning, and
  text-to-speech wired into a single pipeline (with push-to-talk and optional
  Voice Activity Detection).
- 🧑‍⚕️ **3D talking avatar** — rendered with React Three Fiber / Three.js with
  lip-sync and animations.
- 🩺 **SOCRATES symptom exploration** — the AI guides the patient through a
  structured medical history.
- 📝 **Clinical summaries** — generates symptom, diagnostic, and medical
  summaries at the end of a session.
- 📱 **End-session & booking flow** — the AI proposes ending the session and
  generates a scannable QR code linking to the appointment booking system.
- 💾 **Session persistence** — conversations and summaries are stored in
  MongoDB.

## Tech stack

| Area            | Technology                                              |
| --------------- | ------------------------------------------------------- |
| Framework       | Next.js 14 (App Router), React 18                       |
| 3D / rendering  | Three.js, @react-three/fiber, @react-three/drei         |
| State           | Zustand                                                 |
| Styling         | Tailwind CSS, Framer Motion                             |
| LLM             | DeepSeek (primary) with OpenAI fallback                 |
| Speech-to-text  | OpenAI Whisper                                          |
| Text-to-speech  | Azure Cognitive Services Speech                         |
| Database        | MongoDB (Mongoose)                                      |

## Getting started

### Prerequisites

- Node.js 18+ and npm
- A MongoDB connection string
- API keys for DeepSeek (or OpenAI), OpenAI (for Whisper STT), and Azure Speech

### Installation

```bash
cd ai-teach
npm install
```

### Configuration

Copy the example environment file and fill in your own credentials:

```bash
cp .env.example .env.local
```

Required variables (see [`ai-teach/.env.example`](ai-teach/.env.example)):

| Variable             | Description                                            |
| -------------------- | ------------------------------------------------------ |
| `OPENAI_API_KEY`     | Used for Whisper STT and as the LLM fallback           |
| `DEEPSEEK_API_KEY`   | Primary LLM provider API key                           |
| `DEEPSEEK_API_URL`   | DeepSeek API base URL                                  |
| `DEEPSEEK_MODEL`     | DeepSeek model name                                    |
| `AZURE_SPEECH_KEY`   | Azure Cognitive Services Speech key (TTS)              |
| `AZURE_SPEECH_REGION`| Azure Speech region                                    |
| `MONGODB_URI`        | MongoDB connection string                              |

> **Note:** `.env.local` holds secrets and is git-ignored. Never commit real keys.

### Run

```bash
npm run dev      # start the dev server at http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
npm run lint     # run ESLint
```

## Project structure

```
RAKIT/
├── ai-teach/                # Next.js application
│   ├── src/
│   │   ├── app/             # App Router pages and API routes
│   │   │   └── api/         # speech, tts, ai, sessions, parameters endpoints
│   │   ├── components/      # React components (avatar, chat, modals)
│   │   ├── hooks/           # speech pipeline, VAD, app state
│   │   ├── lib/             # DeepSeek client, MongoDB, helpers
│   │   └── models/          # Mongoose models (Session, Parameter)
│   └── public/              # avatar models, images, static assets
└── LICENSE
```

## License

See [LICENSE](LICENSE).
