# Copilot Instructions for RAKIT/ai-teach

## Project Overview
- **RAKIT/ai-teach** is a Next.js app with custom AI teaching features, using React components, API routes, and MongoDB integration.
- Major directories:
  - `src/app/`: Next.js app structure, including API endpoints and global styles.
  - `src/components/`: React components for UI and interaction.
  - `src/hooks/`: Custom React hooks (e.g., `useAITeacher.js`).
  - `src/lib/`: Utility libraries (e.g., MongoDB connection).
  - `src/models/`: Data models (e.g., `Session.js`).
  - `public/models/`: 3D assets (GLB/FBX) for teacher avatars and classroom scenes.

## Architecture & Data Flow
- **Frontend**: React components in `src/components` interact with hooks and API endpoints.
- **Backend**: API routes in `src/app/api/*` handle AI, session, speech, and TTS logic. MongoDB is used for session persistence.
- **Assets**: 3D models and images in `public/models` and `public/images` are used for avatar rendering.
- **AI Integration**: Custom logic for AI teacher responses is in `src/hooks/useAITeacher.js` and API routes under `src/app/api/ai/`.

## Developer Workflows
- **Install dependencies**: `npm install` (run in `ai-teach` directory)
- **Run dev server**: `npm run dev` (in `ai-teach`)
- **Build for production**: `npm run build`
- **Start production server**: `npm start`
- **Tailwind CSS**: Configured via `tailwind.config.js` and `postcss.config.js`
- **MongoDB**: Connection logic in `src/lib/mongodb.js`. Update `.env.local` for DB credentials.

## Project-Specific Patterns
- **API routes**: Use Next.js route handlers in `src/app/api/*/route.js`. Each route is a separate file.
- **Session model**: Defined in `src/models/Session.js`, used for tracking user sessions and messages.
- **Component structure**: UI logic is separated into small, focused components (see `src/components/Teacher.jsx`, `MessagesList.jsx`, etc.).
- **Custom hooks**: Encapsulate AI logic in hooks (see `useAITeacher.js`).
- **3D assets**: Referenced directly from `public/models` for avatar/classroom rendering.

## Integration Points
- **MongoDB**: All session/message persistence uses MongoDB via Mongoose (see `mongodb.js`, `Session.js`).
- **AI/LLM**: AI teacher logic is handled in API routes and hooks, with extensible endpoints for future models.
- **Speech/TTS**: API endpoints for speech and TTS are in `src/app/api/speech/` and `src/app/api/tts/`.

## Examples
- To add a new API route: create a new folder under `src/app/api/`, add `route.js` with handler logic.
- To add a new React component: place in `src/components/`, import in relevant page/component.
- To update session logic: modify `src/models/Session.js` and corresponding API route.

## Conventions
- Use ES modules and modern React (function components, hooks).
- Keep API route logic isolated per endpoint.
- Store all assets in `public/` for direct access.
- Use Tailwind CSS for styling.

---
_If any section is unclear or missing, please provide feedback for further refinement._
