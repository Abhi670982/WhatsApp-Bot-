# Abhi AI — System Architecture Documentation

This document describes the design layers, data flow, and services of the Abhi AI WhatsApp bot.

---

## 1. Architectural Layers

The system follows a clean separation of concerns:

```
                  ┌───────────────────────┐
                  │   React Dashboard     │ (Vite Frontend)
                  └───────────┬───────────┘
                              │ Socket.IO / REST API
                              ▼
                  ┌───────────────────────┐
                  │    Express Server     │ (Backend API Gateway)
                  └───────────┬───────────┘
                              │
            ┌─────────────────┴─────────────────┐
            ▼                                   ▼
┌───────────────────────┐           ┌───────────────────────┐
│   WhatsApp Service    │           │   Dashboard Service   │
│  (whatsapp-web.js)    │           │  (System Telemetry)   │
└───────────┬───────────┘           └───────────────────────┘
            │
            ▼
┌───────────────────────┐
│     Memory Service    │ (Context Engine)
└───────────┬───────────┘
            │
            ├───────────────────────────────────┐
            ▼                                   ▼
┌───────────────────────┐           ┌───────────────────────┐
│  Smart Reply Engine   │           │   Learning Service    │
│  (Evaluation/Draft)   │           │ (Personality Profile) │
└───────────┬───────────┘           └───────────┬───────────┘
            │                                   │
            └─────────────────┬─────────────────┘
                              ▼
                  ┌───────────────────────┐
                  │      AI Service       │ (OpenAI-compatible)
                  └───────────┬───────────┘
                              ▼
                  ┌───────────────────────┐
                  │   Mongoose / MongoDB  │ (Persistence)
                  └───────────────────────┘
```

---

## 2. Key Services

### `AIService` (`backend/src/services/ai/ai.service.ts`)
- **Responsibility**: Wraps OpenAI-compatible APIs (Gemini, Grok, etc.) to run completions.
- **Resilience Features**:
  - **Retries**: 3 attempts with exponential backoff on connection errors or rate limits.
  - **Circuit Breaker**: Trips for 30s after 5 consecutive failures to prevent lockups.
  - **Response Cache**: LRU cache (5-minute TTL) avoiding redundant completions for identical contexts.
  - **Diagnostics**: Tracks latency, token counts, and provider names.

### `WhatsAppService` (`backend/src/services/whatsapp.service.ts`)
- **Responsibility**: Listens for message events, tracks connectivity, and delivers replies.
- **Reliability Features**:
  - **Unified Event**: Uses `message_create` to capture both incoming and manual phone replies reliably.
  - **Deduplication**: Message cache with TTL tracking ensuring no double evaluations.
  - **Heartbeat Check**: Polls state every 30s and schedules reconnects on disconnect.
  - **Exponential Backoff**: Delay scales dynamically from 5s to 60s.

### `MemoryService` (`backend/src/services/memory.service.ts`)
- **Responsibility**: Collects conversation history, summarizes chat flow, and tracks contact details.
- **Optimization**: Context is refreshed periodically (every 10 messages) rather than on every message. Long messages are truncated to avoid prompt token overflow.

### `LearningService` (`backend/src/services/learning.service.ts`)
- **Responsibility**: Automatically refines Abhi's style profile by comparing draft suggestions to actual manual replies.
- **Metrics Tracked**: Emoji frequency, formality, abbreviation rate, humor, reply timings, greetings, sign-offs, and Hindi/English mixing rate.

---

## 3. Data Schema (MongoDB)

1. **User**: Holds the username and the core `personalityProfile` weights.
2. **Contact**: Tracks name, nickname, relationship type, and custom preferences.
3. **Chat**: Holds conversation flow summaries, current topic, and pending questions.
4. **Message**: Log of all sent/received text messages.
5. **Reply**: Log of AI decisions (drafted, approved, ignored).
