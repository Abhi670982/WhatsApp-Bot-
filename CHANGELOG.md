# Changelog

All notable architectural changes and refactoring updates for the Abhi AI platform are documented here.

---

## [1.1.0] - 2026-07-09

### Added
- **AI Service Abstraction Layer**: Created `ai-provider.types.ts` and `ai-providers.config.ts` defining presets for 5 major providers: Gemini, Grok, OpenAI, Claude, and DeepSeek.
- **Circuit Breaker & Resilience**: Added a circuit breaker to the AI completions engine that halts requests for 30s after 5 consecutive failures, resolving lockups.
- **Caching**: Implemented an in-memory LRU prompt cache (5-minute TTL) for identical chat completions.
- **Heartbeat Monitor**: Added a 30s connection heartbeat to `WhatsAppService` using `client.getState()` to proactively detect silent connection losses.
- **System Metrics & Telemetry**: Exposed system resources (Memory RSS, Heap, CPU Load, Uptime, total database size) on the dashboard stats panel.
- **Linguistic Metrics**: Added Hinglish (Romanized Hindi) mixing rate, average reply delay timings, greetings (openers), and sign-offs (closers) tracking to the learning service profile.

### Fixed
- **Message Flow Reliability**: Unified incoming message event listeners to a single `message_create` channel. Added status broadcasts (`status@broadcast`) and media messages filtering. Added dynamic deduplication with TTL.
- **Startup Latency**: Optimized startup bootstrapping sequence:
  - Express server starts and binds to ports **before** launching Puppeteer, enabling instant dashboard availability.
  - Reduced startup sync of active chats from 40 to 20.
  - Batched chat sync requests in chunks of 5 using `Promise.allSettled`, reducing startup delay by over 80%.
- **Duplicate Frontend Requests**: Removed redundant Axios calls from `ChatDetail.tsx`. Selected contact database IDs are now passed directly as React props.
- **TypeScript & Winston Errors**: Resolved compiler issues with winston transports in `logger.service.ts` and missing imports/type mismatches in `memory.service.ts`.

### Changed
- Environment variables renamed from `GROK_API_KEY`/`GROK_MODEL` to `AI_API_KEY`/`AI_MODEL` for vendor independence (while maintaining backwards compatibility).
- AI wrappers renamed from `GrokService` to `AIService`.
- WhatsApp reconnect logic updated to use exponential backoff, preventing connection loop rate-limits.
