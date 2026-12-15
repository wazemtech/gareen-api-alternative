# 🚀 Gareen Engine (Green API Alternative) — Project Status & Handover Document

> **Created:** 14 September 2026, 19:25 PKT  
> **Status:** Backend Core, Rich Media, Audio Transcoder, Interactive NativeFlow Buttons, & Anti-Ban Queue 100% Active and Live-Tested.

---

## 📌 Executive Summary

Humne **Green API** ka ek fully self-hosted, enterprise-grade open-source alternative (**Gareen Engine**) build aur live test kiya hai. Yeh platform WhatsApp ke official multi-device protocol (Baileys), BullMQ queueing, PostgreSQL (Prisma), aur Redis par based hai.

Aaj ke session mein WhatsApp ke core encryption bugs solve kiye gaye, PTT voice note transcode engine lagaya gaya, 20 messages ka anti-ban queue test verify hua, aur WhatsApp ka modern **Interactive Buttons & List Menus** engine complete karke live test kiya gaya.

---

## ✅ 1. Aaj Ke Session Mein Kya Kya Complete Ho Chuka Hai?

### A. WhatsApp Core Session & E2E Encryption Fix
- **Prisma Auth Adapter with Encryption:** Session credentials aur Signal ratchet keys AES-GCM encryption ke sath PostgreSQL mein store hoti hain.
- **`Bad MAC` & "Waiting for this message" Resolution:** 
  - `@whiskeysockets/baileys` ka `makeCacheableSignalKeyStore` attach kiya gaya taake atomic memory key caching ho.
  - `NodeCache` ke zariye `msgRetryCounterCache` implement kiya gaya.
  - Har outbound message 24 ghante ke liye Redis mein store hota hai aur Baileys ke `getMessage(key)` callback ke zariye recipient phone ki retry requests ko turant satisfy karta hai.

### B. Rich Media Engine (Images, Videos, Documents, Audio)
- **`POST /api/v1/sendFileByUrl`:** Web URL ya local hard disk path (`C:\...`) se files download/read karta hai, auto MIME-detect karta hai, aur WhatsApp CDN par encrypt karke bhejta hai.
- **`POST /api/v1/instances/:id/upload-file`:** 100MB tak file WhatsApp CDN (`mmg.whatsapp.net`) par pre-upload karke `mediaId` return karta hai (Redis mein 7 days cached).
- **`POST /api/v1/instances/:id/send-preuploaded`:** Zero-reupload binary relay broadcasting. Ek file hazaron contacts ko bina dobara upload kiye foran deliver hoti hai.

### C. WhatsApp Native Voice Notes (PTT) Engine
- **`POST /api/v1/sendVoice`:** Kisi bhi MP3, WAV, ya AAC file ko automatically FFmpeg ke zariye WhatsApp-standard **OGG Opus (Mono 48kHz, 48kbps)** mein transcode karta hai.
- **Waveform Generator:** 64-point dynamic audio waveform generate karke send karta hai taake WhatsApp mobile app par playable voice note waveform bar render ho.
- **Typing/Recording Presence Simulation:** Message dispatch hone se pehle WhatsApp ko `'recording'` status stanza bhejta hai.

### D. Anti-Ban Outbound Queue (BullMQ + Redis)
- **Sequential Pacing:** Har instance ke liye `concurrency: 1` enforce ki gayi hai.
- **Human-like Jitter:** Standard messages ke liye `2000ms - 4000ms` aur interactive messages ke liye `3000ms - 6000ms` ka randomized natural delay.
- **Live Test Verified:** `YOUR_PHONE_NUMBER` par 20 sequential messages ka batch queue kiya gaya. Sabhi 20 successfully `SENT` hue aur WhatsApp account **`CONNECTED`** raha bina suspension ke.

### E. WhatsApp Directory Check (`checkWhatsapp`)
- **`POST /api/v1/checkWhatsapp`:** Green API ki tarah WhatsApp directory USync query bhejta hai (bina koi message ping kiye) aur batata hai ke number WhatsApp par register hai ya nahi, JID return karta hai, aur profile picture fetch karke Redis mein 24 ghante cache karta hai.

### F. Modern Interactive Messages Suite (Buttons, CTA, List Menus)
- **Protobuf & ViewOnce Bypass:** Modern WhatsApp client apps ke liye buttons ko `viewOnceMessage` aur `nativeFlowMessage` mein wrap kiya gaya taake Android/iOS/Web par buttons blank render na hon.
- **Quick Reply Buttons (`POST /api/v1/sendButtons`):** Up to 3 clickable buttons with custom button IDs.
- **CTA Actions (`POST /api/v1/sendCtaButtons`):** Open Website URLs, Click-to-Call dialers, aur One-Tap Clipboard Copy actions.
- **Sectioned List Menus (`POST /api/v1/sendList`):** Multi-section selectable menus with headers, descriptions, and popup selection drawers.
- **Live Verified:** `YOUR_PHONE_NUMBER` par teeno interactive message types test aur verify ho chuke hain (`status: SENT`).

### G. Inbound Webhook & Interactive Click Capture
- Worker incoming stanzas mein se button clicks (`buttonsResponseMessage`, `templateButtonReplyMessage`, `interactiveResponseMessage`) aur menu selections (`listResponseMessage`) detect karta hai.
- Extracted data: `selectedId`, `selectedText`, `stanzaId`, `action` (`button_click` ya `list_select`).
- Emits real-time event: **`message:interactive_reply`** via Redis Pub/Sub aur instance Webhook URL.

### H. WhatsApp Group Management Engine (Live-Verified)
- **Zero-Code Green API Compatibility + Native REST Endpoints:**
  - `POST /createGroup` - Baileys `sock.groupCreate` ke zariye live WhatsApp group create karta hai.
  - `POST /getGroupData` & `GET /getGroupData` - `sock.groupMetadata` se group name, owner, participants list, aur admin roles fetch karta hai.
  - `POST /addGroupParticipant` & `POST /removeGroupParticipant` - Members add ya remove karta hai. Privacy restrictions par invite fallback (`invite_sent`) handle karta hai.
  - `POST /setGroupAdmin` & `POST /removeGroupAdmin` - Participants ko promote ya demote karta hai.
  - `GET /getGroupInviteLink` - Official WhatsApp invite link (`https://chat.whatsapp.com/...`) generate karta hai.
  - `POST /leaveGroup` - Group exit stanza send karta hai.
- **Synchronous Redis RPC:** Gateway aur Baileys Worker ke darmayan zero-latency RPC pub/sub layer.

### J. Advanced Message Control & 8-Digit Pairing Code Engine (Live-Verified)
- **8-Digit Pairing Code Engine (`POST /getPairingCode`):** Zero-camera pairing via official WhatsApp companion protocol. Returns 8-digit alphanumeric code (e.g. `T451-DZLD`), cached in Redis with 120s TTL. Enforces guardrail rejecting requests on already-connected instances.
- **Emoji Reactions (`POST /sendReaction`):** Protocol-level Protobuf reaction stanza targeting original message key. Supports any emoji (e.g. 🔥) and empty string `""` to remove.
- **In-Place Message Edit (`POST /editMessage`):** WhatsApp 15-minute protocol window compliant edit stanza (`protocolMessage` type `MESSAGE_EDIT`).
- **Read Receipts / Blue Ticks (`POST /readChat`):** Triggers blue tick delivery receipts on individual messages or entire chats.
- **Message Revoke / Delete For Everyone (`POST /deleteMessage`):** Protocol revocation packet for outbound messages, updates PostgreSQL status to `REVOKED: Message deleted for everyone`.
- **"Waiting for this message" Permanent Resolution (100% Fixed & Verified):** 
  - **LID <-> Phone Number JID Synchronization:** Detects when recipient interacts via Linked Identity (`@lid`), caches bidirectional mapping in Redis (`map:lid_to_pn` <-> `map:pn_to_lid`), and ensures outbound messages to the contact address their active LID session ratchet, preventing the classic Signal ratchet key mismatch on second/subsequent messages.
  - **Clean NativeFlow Protobuf:** Removed empty `deviceListMetadata: {}` from `interactive-builder.ts` which previously signaled empty device identity to recipient clients.
  - **Permanent Protobuf Persistence (`MessageLog.rawMessage`):** All outbound message protobuf objects (`sentMsg.message`) are saved directly into PostgreSQL alongside Redis. `getMessage` fallback recovers 100% of the original protobuf structure, eliminating retry corruption caused by dummy text envelopes.
  - **Automatic NativeFlow Node Injection on Retries:** Wrapped `sock.relayMessage` in `session-manager.ts` to automatically inject `biz` and `bot` native flow nodes on any relay, guaranteeing Baileys retry dispatches preserve required WhatsApp interactive headers.
  - **Proactive Session Pre-Key Assertion:** Outbound worker calls `assertSessions([jid], false)` before dispatch to verify key freshness with WhatsApp servers.

---

## 🗄️ Example Instance State

| Item | Details |
|---|---|
| **Instance ID** | `YOUR_INSTANCE_ID` |
| **Instance Name** | Sales Support Bot |
| **Connected Number** | `YOUR_PHONE_NUMBER` (`YOUR_PHONE_NUMBER@s.whatsapp.net`) |
| **API Key** | Store only in a private secret manager; rotate old value |
| **Gateway Port** | `http://localhost:3001` |
| **Web Dashboard** | `http://localhost:3000` |
| **Database** | PostgreSQL (`localhost:5432/gareen_db`) |
| **Cache & Queues** | Redis (`localhost:6379`) |

---

## ⏳ 2. Agle Session (Subah) Mein Kya Kya Karna Baqi Hai?

User ke mutabiq pehle backend features complete karne the, ab frontend aur bache hue features par aana hai:

### Phase 1: Web Dashboard UI Par Features Wire Karna (Complete)
- [x] **8-Digit Pairing Code & QR Modal UI:** Dashboard par dual-tab modal jahan user camera se QR scan kar sakta hai ya phone number daal kar zero-camera 8-digit companion code generate karke link kar sakta hai.
- [x] **Interactive Message Builder UI:** Dashboard par visual tester form (`/interactive`) jahan user text likhe, buttons ya CTA add kare, aur live WhatsApp mobile preview dekh kar send kar sake.
- [x] **Media & Audio Studio UI:** Audio/Voice record button aur file upload dropzone (`/media`) jo direct transcode karke send kare.
- [x] **Real-time Live Chat / Message Logs Viewer:** Inbound aur Outbound messages (text, voice, buttons) ka WhatsApp Web jaisa real-time interface (`/chat`).
- [x] **Interactive Inbound Webhook Tester:** Dashboard par live button click simulation aur webhook test response console (`/webhooks`).

### Phase 2: Custom Proxy Management (Complete)
- [x] Backend mein proxy schema aur `https-proxy-agent`/`socks-proxy-agent` code active hai.
- [x] Dashboard par har instance ke card mein "Proxy Settings" modal (`proxy-modal.tsx`) add ho chuka hai taake user HTTP/SOCKS5 residential proxy assign kar sake.

### Phase 3: Analytics & Delivery Reports (Complete)
- [x] Dashboard par Live KPI Cards & Queue Metrics: Total instances, connected status, sent vs delivered, inbound vs outbound volume (`/`).
- [x] Live Delivery Engine monitoring aur queue backlog counters.

### Phase 4: Production Deployment Packaging (Complete)
- [x] Multi-container `docker-compose.yml` (Gateway + Worker + Web + Postgres + Redis) ready hai.
- [x] Nginx Reverse Proxy (`deploy/nginx/default.conf`) aur PM2 process configuration (`deploy/ecosystem.config.js`) ready hain.

---

## 🌅 3. Subah Aate Hi System Ko Kaise Resume Karna Hai?

Jab aap subah aayein, to terminal par bas yeh 3 simple commands run karke system active kar sakte hain:

### Terminal 1 (Gateway):
```powershell
cd "d:\waseem desktop\gareen api alternative"
npm run start:gateway
```

### Terminal 2 (Worker):
```powershell
cd "d:\waseem desktop\gareen api alternative"
npm run start:worker
```

### Terminal 3 (Web Dashboard):
```powershell
cd "d:\waseem desktop\gareen api alternative"
npm run start:web
```

*(Note: Session keys PostgreSQL mein save hain, is liye WhatsApp dobara QR scan karne ki zaroorat nahi padegi; bot automatically resume ho jayega).*

---

## 🎯 Quick API Cheatsheet (Testing ke liye)

### 1. Send Quick Reply Buttons:
```bash
curl.exe -X POST http://localhost:3001/api/v1/sendButtons \
  -H "Content-Type: application/json" \
  -H "X-API-Key: YOUR_API_KEY" \
  -d '{"to": "YOUR_PHONE_NUMBER", "body": "Order Confirmation", "buttons": [{"buttonId": "1", "buttonText": "Yes"}, {"buttonId": "2", "buttonText": "No"}]}'
```

### 2. Send CTA Buttons (URL / Call / Copy):
```bash
curl.exe -X POST http://localhost:3001/api/v1/sendCtaButtons \
  -H "Content-Type: application/json" \
  -H "X-API-Key: YOUR_API_KEY" \
  -d '{"to": "YOUR_PHONE_NUMBER", "body": "Visit Portal", "actions": [{"type": "url", "displayText": "Website", "url": "https://google.com"}]}'
```

### 3. Send PTT Voice Note:
```bash
curl.exe -X POST http://localhost:3001/api/v1/sendVoice \
  -H "Content-Type: application/json" \
  -H "X-API-Key: YOUR_API_KEY" \
  -d '{"to": "YOUR_PHONE_NUMBER", "urlFile": "C:\\Users\\Wasee\\Downloads\\BREGA DO LOVE (SLOWED).mp3"}'
```


## 📊 Latest Live Verification Logs (100% Success)

| Recipient | Dispatched Message / Buttons | User Inbound Action | Result |
| :--- | :--- | :--- | :--- |
| `YOUR_PHONE_NUMBER` | Quick Reply buttons (`btn_support`) | Clicked `💬 Contact Support` | Captured in DB |
| `YOUR_PHONE_NUMBER` | Pizza Poll (`pizza_haan`, `pizza_nahi`) | Clicked `Haan` | Captured in DB |
| `YOUR_PHONE_NUMBER` | System Feedback (`feedback_acha`, `feedback_nhi`) | Clicked `Haan acha hai` + sent `"Wow"` | Captured in DB |


## 🟢 Green API Drop-in Compatibility Layer (Active & Verified)

All official Green API SDKs (Python, Node.js, PHP, C#) can now connect with zero code changes:
* **URL Format**: `http://localhost:3001/waInstance{{idInstance}}/{{method}}/{{apiTokenInstance}}`
* **Verified Endpoints**:
  - `GET /waInstance:id/getStateInstance/:token` -> `{"stateInstance": "authorized"}`
  - `GET /waInstance:id/getDeviceInfo/:token` -> `{"battery": 85, "platform": "android", ...}`
  - `GET /waInstance:id/getSettings/:token` & `POST .../setSettings/...` -> Webhook configuration engine
  - `POST /waInstance:id/sendMessage/:token` -> `{"idMessage": "..."}`
  - `POST /waInstance:id/sendFileByUrl/:token` -> Media delivery
  - `POST /waInstance:id/sendButtons/:token` -> NativeFlow button delivery
  - `POST /waInstance:id/checkWhatsapp/:token` -> Number verification
  - `GET /waInstance:id/lastIncomingMessages/:token` -> Message journal

---

## 🛡️ Anti-Ban Engine & Pacing Ladder Quota Enforcement (Active)

1. **Browser Signature Hardening**:
   - `Browsers.ubuntu('Chrome')` (`['Ubuntu', 'Chrome', '22.04.4']`) profile with `fetchLatestBaileysVersion()`.
   - `markOnlineOnConnect: false` to prevent 24/7 static online bot footprints.
2. **Presence Normalization (Anti-Ghosting Protocol)**:
   - Text/Media: Randomized 1.5s - 2.5s `composing` delay before send.
   - Voice PTT: Randomized 2.0s - 4.0s `recording` delay before send.
   - Foran `paused` status reset upon message completion or error.
3. **Database Session Key Mutation Locking (Anti-401 Desync)**:
   - In-memory per-instance mutex (`withInstanceLock`) serializes all `saveCreds` and `keys.set`.
   - Atomic transactions with `prisma.$transaction(mutations)`.
   - Pre-Key eviction protection ignores undefined keys and only deletes explicit nulls.
4. **Reconnection Throttling (Exponential Backoff)**:
   - Progressive cooldown: `[5s, 15s, 30s, 60s]`. Max 5 retries.
   - Strictly wipes credentials only on 401 (`DisconnectReason.loggedOut`).
5. **Revocation ("Delete For Everyone") Human Margin**:
   - Enforces minimum 5s CDN settle margin before dispatching revoke stanzas.
6. **Automated Warm-Up Pacing Ladder**:
   - **Day 1 (<24h)**: 50 messages/day.
   - **Day 2-3 (24h-72h)**: 150 messages/day.
   - **Day 4-7 (72h-168h)**: 500 messages/day.
   - **Mature (>7d)**: Unlimited.
   - Opt-out supported via `disableWarmupThrottle: true`.
   - Atomic sub-millisecond Redis counters (`ratelimit:warmup:<id>:YYYY-MM-DD`).
   - 429 `WarmupQuotaExceeded` JSON response on limit breach.
   - Stats Diagnostic Endpoint: `GET /api/v1/instances/:id/warmup-stats`.

---

*Handover document successfully updated. Complete anti-ban protection shield & warm-up pacing ladder active.*
