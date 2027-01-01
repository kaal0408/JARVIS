# JARVIS AI

A lightweight bilingual (English/Hindi) personal assistant with local browser storage, voice input/output, live weather, live news, notes, tasks, reminders and a Progressive Web App shell.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

```bash
npm install
npm start
```

Open http://localhost:3000.

## Verify the project

```bash
npm run check
npm test
```

The automated tests use Node's built-in test runner and do not require a paid API key.

## API endpoints

- `GET /api/health` — health check
- `GET /api/status` — backwards-compatible status endpoint
- `GET /api/mastra/observability` — privacy-safe in-memory workflow metrics (counts, outcomes and durations; no prompts or payloads)
- `GET /api/live/weather?city=Jaipur` — current weather and a three-day forecast
- `GET /api/live/news?q=technology` — recent news headlines
- `GET /api/search?q=your%20question` — Wikipedia-based search results

## Deployment

For Render, use the repository root as the Root Directory and `npm start` as the Start Command. The server listens on the `PORT` environment variable supplied by the host.

## Privacy and storage

Tasks, notes, reminders, chats and saved memories are stored in the browser's local storage on that device. They are not synced to a server. Export a backup from Settings before clearing browser data.

## Notes

- Live weather and news depend on their public data providers and may occasionally be delayed or unavailable.
- News article links open the publisher's page in a new tab.
- Voice input support depends on the browser and its speech-recognition implementation.
