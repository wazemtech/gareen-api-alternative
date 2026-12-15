# Gareen WhatsApp Multi-Device Gateway & Protocol Engine

A production-grade, enterprise WhatsApp multi-device gateway, control plane, and protocol engine designed for high throughput, zero downtime, and spam compliance.

---

## 🏗️ Architecture Overview

```
                          [ Client Browser / Public API Consumers ]
                                              │
                         ┌────────────────────┴────────────────────┐
                         │                                         │
                   (Dashboard HTTP)                        (Public API / QR)
                         ▼                                         ▼
            ┌────────────────────────┐                ┌────────────────────────┐
            │   apps/web (Next.js)   │                │ apps/gateway (Fastify) │
            │  Tailwind + shadcn/ui  │                │  JWT & Hashed API Keys │
            │  TanStack React Query  │                │   Zod Schema Engine    │
            │   Socket.io-client     │◄───────────────┤   Socket.io Server     │
            └────────────────────────┘  (Live Stream) └───────────┬────────────┘
                                                                  │
                                                       (BullMQ & Redis Pub/Sub)
                                                                  ▼
                                                      ┌────────────────────────┐
                                                      │  apps/worker (Baileys) │
                                                      │  • Isolated Sockets    │
                                                      │  • Jitter (2–5s)       │
                                                      │  • Webhook Dispatcher  │
                                                      └───────────┬────────────┘
                                                                  │
                                            ┌─────────────────────┴─────────────────────┐
                                            ▼                                           ▼
                                ┌───────────────────────┐                   ┌───────────────────────┐
                                │   PostgreSQL (Prisma) │                   │    Redis (In-Memory)  │
                                │ • AES-256-GCM Keys    │                   │ • Outbound/Inbound Q  │
                                │ • Instances & Logs    │                   │ • Session Locks       │
                                │ • Hashed API Keys     │                   │ • Ephemeral QR Stream │
                                └───────────────────────┘                   └───────────────────────┘
```

---

## 🚀 Technology Stack

| Layer | Technology | Key Capabilities |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router, TS) | Modern dashboard, Tailwind CSS, shadcn/ui components, TanStack Query, Socket.io client for live QR code updates |
| **Control Plane Gateway** | Fastify (TypeScript) | Ultra-low latency HTTP engine, JWT for dashboard, SHA-256 hashed API keys (`x-api-key`), Zod validation, Socket.io gateway |
| **WhatsApp Worker Engine** | `@whiskeysockets/baileys` | Isolated session processes, connection lifecycle management, automated reconnect |
| **Session Security** | Custom Prisma Auth Store | Multi-device auth keys serialized & encrypted using **AES-256-GCM** in PostgreSQL |
| **Queues & Rate Limiting** | BullMQ + Redis | Outbound message queue (concurrency 1 per instance, 2,000–5,000ms randomized jitter); Inbound webhook queue with exponential backoff |
| **Database & Cache** | PostgreSQL 16 + Redis 7 | Prisma ORM, distributed locks (`lock:instance:<id>`), temporary QR caches |
| **Infrastructure** | Docker Compose / PM2 / Nginx | Multi-container setup, WebSocket reverse proxying (`Upgrade`), SSL termination |

---

## 📁 Monorepo Structure

```
gareen-api-alternative/
├── apps/
│   ├── web/                     # Next.js 14 App Router Dashboard & API Docs
│   │   ├── src/app/             # Pages: Dashboard overview, Instances, Docs
│   │   ├── src/components/      # UI components, Live QR stream modal, Instance cards
│   │   └── src/hooks/           # TanStack Query & Socket.io realtime hooks
│   ├── gateway/                 # Fastify Control Plane API
│   │   ├── src/plugins/         # Auth (JWT & x-api-key), Prisma, Redis, Queues, Socket.io
│   │   ├── src/routes/          # Auth, Instances, Messages, API Keys, Webhooks
│   │   └── src/server.ts        # Fastify HTTP server entrypoint
│   └── worker/                  # Baileys WhatsApp Engine & BullMQ Worker
│       ├── src/auth/            # Custom Prisma Auth Adapter with AES-256-GCM
│       ├── src/sessions/        # Session Manager & distributed Redis locks
│       └── src/queues/          # Outbound (jitter) & Inbound (webhook backoff) workers
├── packages/
│   ├── database/                # Prisma schema, migrations & shared DB client
│   └── shared/                  # Common TypeScript interfaces, DTOs & Zod schemas
├── deploy/
│   ├── docker/                  # Dockerfiles for gateway, worker, web
│   ├── nginx/                   # Nginx reverse proxy with WebSocket upgrade support
│   └── ecosystem.config.js      # PM2 deployment configuration for bare VPS
├── docker-compose.yml           # Multi-service stack (Postgres, Redis, Gateway, Worker, Web, Nginx)
└── .env.example                 # Comprehensive environment variable definitions
```

---

## ⚡ Quickstart & Local Setup

### 1. Prerequisites
- **Node.js**: v20+ or v24+
- **PostgreSQL**: Local instance or Docker container (Port 5432)
- **Redis**: Local instance or Docker container (Port 6379)

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Ensure your `DATABASE_URL`, `REDIS_HOST`, and `SESSION_ENCRYPTION_KEY` are properly defined.

### 4. Database Setup & Prisma Generation
```bash
# Push schema directly to database
npm run db:push

# Or run Prisma generate
npm run db:generate
```

### 5. Start Development Servers
You can start individual services or all together:
```bash
# Start all workspaces concurrently
npm run dev

# Or start specific services:
npm run dev:gateway   # Fastify API (http://localhost:4000)
npm run dev:worker    # Baileys & BullMQ Worker
npm run dev:web       # Next.js Dashboard (http://localhost:3000)
```

---

## 🐳 Docker Deployment

To launch the full stack with isolated containers:

```bash
docker compose up -d
```

This boots:
1. `gareen_postgres` (Port 5432)
2. `gareen_redis` (Port 6379)
3. `gareen_gateway` (Port 4000)
4. `gareen_worker` (Background protocol worker)
5. `gareen_web` (Port 3000)
6. `gareen_nginx` (Ports 80 / 443 with WebSocket upgrades)

---

## 🖥️ Direct VPS Deployment (PM2)

If deploying directly on an Ubuntu/Debian VPS without Docker:

```bash
# 1. Build all packages and applications
npm run build

# 2. Apply database migrations
npm run db:push

# 3. Start cluster with PM2
npm run pm2:start

# Check logs
npm run pm2:logs
```

---

## 🔒 Security & Key Persist Design

### AES-256-GCM Session Encryption
WhatsApp multi-device session credentials (`creds` and `SignalKeyStore` pre-keys) contain cryptographic secrets. Instead of saving raw JSON strings in the database, the engine encrypts every record using **AES-256-GCM** with a unique Initialization Vector (IV) and authentication tag:
```typescript
{
  ciphertext: "<hex-encrypted-data>",
  iv: "<16-byte-hex-iv>",
  authTag: "<16-byte-hex-tag>"
}
```

### Hashed API Keys
When generating an API key in the dashboard or via API:
- Plaintext `gk_live_<entropy>` is provided to the user once.
- The control plane stores only the **SHA-256 hash** (`keyHash`) in PostgreSQL.
- Fastify queries the hash, verifies scopes (`messages:send`, `instances:manage`, etc.), and caches active keys in Redis for 5 minutes.

---

## 📡 API Reference Quickstart

### Send Text Message
```bash
curl -X POST http://localhost:4000/api/v1/instances/{instanceId}/messages/text \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_API_KEY" \
  -d '{
    "to": "YOUR_PHONE_NUMBER",
    "text": "Hello from Gareen WhatsApp Gateway!"
  }'
```

### Send Media (Image, Video, Document)
```bash
curl -X POST http://localhost:4000/api/v1/instances/{instanceId}/messages/media \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_API_KEY" \
  -d '{
    "to": "YOUR_PHONE_NUMBER",
    "type": "IMAGE",
    "mediaUrl": "https://example.com/invoice.jpg",
    "caption": "Your monthly invoice"
  }'
```

### Webhook Verification (HMAC SHA-256)
When configuring a `webhookSecret`, every inbound HTTP request will include the header `X-Gareen-Signature`:
```javascript
const signature = req.headers['x-gareen-signature'];
const computed = 'sha256=' + crypto.createHmac('sha256', secret).update(JSON.stringify(req.body)).digest('hex');
if (crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(computed))) {
  // Authorized webhook payload
}
```
