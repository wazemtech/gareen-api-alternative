# n8n-nodes-gareen

[![npm version](https://img.shields.io/npm/v/n8n-nodes-gareen.svg)](https://www.npmjs.com/package/n8n-nodes-gareen)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Community n8n nodes for **Gareen Engine** — a self-hosted, Green-API compatible WhatsApp gateway.

---

## Nodes

### 🟢 Gareen Engine (Action Node)

Send WhatsApp messages and manage your Gareen Engine instance.

**Message Operations:**
| Operation | Description |
|-----------|-------------|
| Send Text | Send a plain text message |
| Send Image | Send an image with optional caption |
| Send File | Send a document or file |
| Send Audio | Send a voice/audio message |
| Send Location | Send a GPS location pin |
| Send Poll | Send a poll with multiple options |
| Send Contact | Send a contact card (vCard) |

**Instance Operations:**
| Operation | Description |
|-----------|-------------|
| Check Health | Check instance connection status |
| List Queue | View the current message queue |
| Start Sync | Force-sync the WhatsApp session |
| Logout | Logout from WhatsApp |

---

### ⚡ Gareen Engine Trigger (Webhook Node)

Receive incoming WhatsApp messages and events from your Gareen Engine instance.

**Supported Events:**
- All Events
- Incoming Message
- Message Read
- Instance Status Change

---

## Prerequisites

- A running **Gareen Engine** instance ([GitHub](https://github.com/waseemakramdev/gareen-engine))
- n8n version `>=0.198.0`

---

## Installation

### Via n8n Community Nodes (Recommended)

1. Go to **Settings → Community Nodes**
2. Click **Install**
3. Enter: `n8n-nodes-gareen`
4. Click **Install**

### Manual Install (Self-hosted n8n)

```bash
npm install n8n-nodes-gareen
```

---

## Configuration

After installing, add **Gareen Engine API** credentials:

| Field | Description |
|-------|-------------|
| Base URL | Your Gareen Engine server URL (e.g. `http://your-server:3001`) |
| API Key | Your server's API key |

---

## Using the Trigger Node

1. Add a **Gareen Engine Trigger** node to your workflow
2. Copy the **Webhook URL** shown in the node
3. In your Gareen Engine instance settings, paste that URL as the webhook endpoint
4. Activate the workflow — it will now receive incoming messages

---

## Compatibility

| n8n Version | Status |
|-------------|--------|
| 0.198.0+ | ✅ Supported |
| 1.x | ✅ Supported |

---

## License

MIT © [Waseem Akram](https://github.com/waseemakramdev)
