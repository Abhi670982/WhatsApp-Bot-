# Abhi AI — Personal Communication Agent

Abhi AI is a production-ready, modular AI Personal Communication Agent designed to act as your digital clone. It observes, logs, and automatically or semi-automatically handles your conversations on WhatsApp (with future support for Instagram, Telegram, Gmail, etc.) in your specific speaking style.

The system is split into two components:
1. **Backend Service**: An Express + Socket.IO server utilizing TypeScript that hooks into WhatsApp via `whatsapp-web.js` (Puppeteer), accesses long-term memory patterns in MongoDB, and queries Grok (x.ai API) to generate context-rich replies.
2. **Frontend Dashboard**: A premium, responsive glassmorphic dark-mode React application powered by Vite, Tailwind CSS, Lucide Icons, and Socket.IO-client. It enables real-time interaction, telemetry charting, config updates, and manual draft approvals.

---

## 💡 Running for Personal Use

If you want to use this personal communication agent for your own WhatsApp account, follow these simple steps:
1. **Get an API Key**: Obtain a Grok API Key from x.ai (or any OpenAI-compatible provider).
2. **Setup MongoDB**: Install MongoDB locally or use a free cloud database (MongoDB Atlas).
3. **Configure Environment**: Copy `backend/.env.example` to `backend/.env` and paste your API key and MongoDB URI.
4. **Scan QR Code**: Boot up the development environment (`npm run dev`), navigate to the frontend dashboard (`http://localhost:5173`), and scan the QR code with WhatsApp Link Device.

---
## 🛠️ Architecture & Folder Structure

```
/
├── package.json                   # Root workspace scripts configuration
├── docker-compose.yml             # Orchestration for Mongo, Backend, and Frontend
├── Dockerfile.backend             # Containerizes backend (installs Puppeteer dependencies)
├── Dockerfile.frontend            # Containerizes frontend static build served via Nginx
├── README.md                      # Setup and deployment documentation
│
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example               # Template environment variables
│   ├── src/
│   │   ├── index.ts               # Core entrypoint (HTTP Server + WebSockets + DB initialization)
│   │   ├── config/
│   │   │   ├── db.ts              # MongoDB Mongoose connector
│   │   │   └── logger.ts          # Custom Winston logs config
│   │   ├── models/                # Mongoose database models
│   │   ├── repositories/          # Type-safe Repository Pattern layers
│   │   ├── services/              # Core business services (Grok, Memory, Learning, ReplyEngine, etc.)
│   │   ├── routes/                # Express REST router definitions
│   │   └── tests/
│   │       └── runTests.ts        # Database-seeded integration test suite
│   └── logs/                      # Winston runtime logs outputs
│
└── frontend/
    ├── package.json
    ├── vite.config.ts             # Vite bundler configs & proxy rules
    ├── tailwind.config.js         # CSS theme properties
    ├── postcss.config.js          # PostCSS processor configurations
    ├── nginx.conf                 # SPA static routing and backend proxy mapping
    ├── index.html                 # HTML entry point
    └── src/
        ├── main.tsx
        ├── App.tsx                # Dashboard dashboard controller
        ├── index.css              # Custom styling definitions (glassmorphism layer)
        └── components/            # Isolated React widgets (QR scanners, message threads)
```

---

## 🚀 Key Features

* **Real-time Synchronization**: Interactive status overlays and live messaging feeds synchronized across HTTP REST routing and Socket.IO.
* **Smart Reply Engine**: Evaluates if the agent should answer, wait, react (emoji reactions), or ignore.
* **Linguistic Clone Models**: Grok parses speech structures, capitalization habits, word counts, emojis, abbreviations, and formality ratings.
* **Context Compress Engine**: Extends history windows using dynamic conversational summaries, topics discussed, relationship indexes, and pending unanswered questions in MongoDB.
* **Linguistic training (Learning Mode)**: Compares generated AI drafts with your manual user replies to adjust personality sliders.
* **Auto, Assist, & Learning Modes**:
  * **Learning Mode**: Generates mock suggestions silently, waiting for manual answers to align profiling weights.
  * **Assist Mode**: Pre-populates suggestions on the dashboard, allowing you to edit, approve, or reject draft completions.
  * **Auto Mode**: Responds automatically to whitelisted contacts using randomized human delays and typing indicator actions.

---

## ⚡ Quick Start

### Prerequisites
- Node.js 18+ installed.
- MongoDB server running locally (or a cloud Atlas URI).
- A **Grok API Key** from x.ai (or any OpenAI-compatible key).

### 1. Installation
In the project root directory, run the following command to install dependencies across the entire workspace (both backend and frontend packages):
```bash
npm install
```

### 2. Environment Configuration
Navigate to the `backend` folder, create a `.env` file from the example template, and fill in your API key and Mongo URI:
```bash
cd backend
cp .env.example .env
```
Open `.env` and set:
```env
GROK_API_KEY=your_xai_grok_api_key
MONGODB_URI=mongodb://localhost:27017/abhi-ai
```

### 3. Run Development Environment
From the project **root** directory, boot up both the backend server and frontend Vite dashboard in parallel:
```bash
npm run dev
```
This runs:
* Backend: `http://localhost:5000`
* Frontend: `http://localhost:5173`

Open your web browser to `http://localhost:5173` to access the dashboard. Scan the generated QR code on your phone with WhatsApp to authorize the agent.

---

## 🐳 Docker Deployment (Docker Compose)

The project includes multi-stage Docker builds orchestrating static Nginx routing and Puppeteer dependency injections.

1. Configure your environment secrets in `backend/.env`.
2. Run docker compose from the root folder:
```bash
docker-compose up --build
```
* The Nginx frontend dashboard will be available at `http://localhost:8080`.
* The MongoDB volume and WhatsApp authorization caches (`.wwebjs_auth`) persist automatically across container restarts.

---

## 🔬 Running Integration Tests

Ensure MongoDB is running locally on port 27017, then run the database-seeded integration tests:
```bash
cd backend
npm run test
```
The test suite isolates testing contexts by seeding dummy messages, compiling conversational engines, and validating reply selectors against mock Grok endpoints without exhausting API limits.

---

## 📡 REST API Schemas Reference

* `GET /api/config`: Fetch the system configuration metrics.
* `POST /api/config`: Save system configurations (mode shifts, delay seconds, whitelist filters).
* `GET /api/chats`: Fetch conversation indexes with moods, topics, nicknames, and pending drafts.
* `GET /api/chats/:id/messages`: Retrieve the recent 50 messages of a conversation.
* `POST /api/replies/:id/approve`: Transmit a drafted AI suggestion (optionally overridden in request body).
* `POST /api/replies/:id/reject`: Discard a drafted reply.
* `POST /api/replies/manual-send`: Manually dispatch and log a custom message.
* `PATCH /api/contacts/:id`: Modify contact nicknames, relationship definitions, and preference tags.
* `GET /api/logs`: Pull Winston logs.
* `GET /api/stats`: Fetch telemetry logs (latency charts, api calls, tokens).

---

## 🛡️ Production Considerations
- **Memory Consumption**: Run in environments with at least 1.5 GB RAM because running headful browser instances (Puppeteer) inside server environments can trigger Out Of Memory crashes on low-end servers.
- **WhatsApp Web Limits**: If utilizing `Auto Mode`, keep delay limits higher (`MIN_DELAY=8`, `MAX_DELAY=30`) to protect the client account from spam flags.
