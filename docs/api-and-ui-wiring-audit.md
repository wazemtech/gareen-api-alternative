# API and UI wiring audit

> Historical snapshot before implementation. See [current implementation status](feature-wiring-implementation.md) and the regenerated CSV for current coverage.

Source audit of the current workspace on 2026-11-08. No live send, account mutation or end-to-end test was performed. Route presence does not prove functional readiness.

## Counts

- 453 explicitly registered HTTP method + URL combinations.
- 347 under `/api/v1`, 77 Green API compatibility routes, 28 root chat/message-control aliases, and 1 `/health` route.
- 349 route declarations in route modules, plus the health declaration; repeated module prefixes expand these to 453 URLs.
- Excludes automatic HEAD/CORS/Socket.io transport routes. Aliases count separately; these are not 453 distinct capabilities.
- MCP exposes eight tools behind one counted HTTP route.

## Route categories

| Category | Registered endpoints |
| --- | ---: |
| Authentication | 3 |
| WhatsApp instances and profile settings | 19 |
| Messages, polls, locations and contact cards | 20 |
| API-key management | 3 |
| Webhook delivery logs and test | 2 |
| WhatsApp number checks | 4 |
| Files, voice notes and stickers | 18 |
| Interactive buttons, CTA and lists | 12 |
| Workspace analytics | 2 |
| CRM, contacts, campaigns, AI, team inbox | 57 |
| External CRM / commerce integrations | 9 |
| Campaign and agent analytics | 4 |
| Bot flows | 6 |
| WhatsApp Status | 11 |
| History, synchronization, forwarding and downloads | 4 |
| Catalogs, products, collections and orders | 18 |
| Official Meta Cloud API accounts and templates | 7 |
| Agency, reseller customers, quotas and billing | 13 |
| Channel connectors and fallback rules | 9 |
| Outbound queues, call journal, synchronization and native contacts | 18 |
| Events, simulation, signatures, OpenAPI, Postman, SDK and packages | 8 |
| MCP JSON-RPC (8 tools behind one HTTP endpoint) | 1 |
| Account health, history and campaign safety settings | 3 |
| WhatsApp group administration | 40 |
| Pairing, reactions, message edits/deletes, read receipts and chat actions | 84 |
| Green API compatibility | 77 |
| Gateway health | 1 |

## Already connected in the dashboard (source verified)

Authentication, instance CRUD/QR/pairing/restart, API-key create/list/revoke, delivery-hold settings, call suppression/proxy settings, real message logs, text/files/voice/sticker messaging, avatars, read receipts, archive/mute/clear/delete chat, interactive messages, webhook settings/test/logs, CRM contacts/campaigns/templates/automations/team inbox, integration management, basic Status/Meta/catalog/order/flow/agency/fallback/history tools. Coverage is partial within several of these areas. External provider credentials and live behavior were not re-tested.

## Confirmed gaps

### 1. External API-key access

75 CRM / campaign-analytics / flow / integration-management routes currently require dashboard JWT. The 8 integration-management routes are JWT-protected; the inbound integration hook instead has its own integration token. These features are not yet uniformly available through x-api-key.

Evidence: `apps/gateway/src/routes/crm.routes.ts:105; campaign-analytics.routes.ts:73; flows.routes.ts:6; integrations.routes.ts:55`.

### 2. API playground

Only six operations are selectable: list instances, get instance, list messages, webhook deliveries, send text, send media. Other backend operations have no playground form.

Evidence: `apps/web/src/lib/playground.ts:4`.

### 3. API documentation

Generated OpenAPI lists only five paths / seven operations. Postman collection and SDK templates are curated subsets, not a generated complete catalog.

Evidence: `apps/gateway/src/routes/developer.routes.ts:63`.

### 4. Queue operations

All 18 operations-module endpoints have no direct API-client calls in the dashboard: queue listing/count, pause/resume/clear, cancel/priority/retry, call journal/analytics/callback, connection timeline, sync health/start, native-contact CRUD/audit.

Evidence: `apps/gateway/src/routes/operations.routes.ts`.

### 5. Health and warmup

Account-health score/history/settings and instance warmup statistics/health exist in backend but have no complete dashboard panel.

Evidence: `apps/gateway/src/routes/account-health.routes.ts; instances.routes.ts`.

### 6. Developer tooling

Event journal, event simulator, signature debugger, generated OpenAPI/Postman, SDK download and integration-package downloads have backend routes but no dedicated developer screen. MCP also lacks a dashboard setup screen.

Evidence: `apps/gateway/src/routes/developer.routes.ts; mcp.routes.ts`.

### 7. Live chat tools

Reaction, edit-message, delete-message and contact-info endpoints exist but are not wired to complete chat UI actions. Group creation/administration exists but New group redirects to the platform page. Poll/contact/location endpoints are not connected to the live-chat attachment actions.

Evidence: `apps/web/src/app/chat/page.tsx:240; apps/web/src/components/whatsapp/wa-composer.tsx`.

### 8. UI-only / incomplete chat controls

Favourites filter always excludes every row; New list has an empty handler; Crop/Rotate and Add Text preview buttons have no handlers. Many context-menu actions return an unsupported message. Voice/video call controls explicitly report unsupported.

Evidence: `apps/web/src/components/whatsapp/wa-chats-sidebar.tsx:31; wa-media-preview.tsx:146; apps/web/src/app/chat/page.tsx:244`.

### 9. WhatsApp Status advanced actions

Dashboard supports text/image/video publishing and saved campaign history; voice Status, cancellation/deletion, statistics and incoming/outgoing status-history APIs have no complete controls.

Evidence: `apps/web/src/app/platform/page.tsx:47; apps/gateway/src/routes/status.routes.ts`.

### 10. Commerce advanced actions

Basic create/add/send/order status is wired. Collection CRUD/reordering, WhatsApp catalog import/export sync and full catalog/product editing/deletion remain backend-only.

Evidence: `apps/web/src/app/platform/page.tsx:69; apps/gateway/src/routes/commerce.routes.ts`.

### 11. Profile and CRM management

Profile photo/about updates lack a profile editor. Several CRM endpoints lack UI actions: knowledge document append/index/search, agent tools, automation-run history, template edit/delete/history/preview, and portions of team administration.

Evidence: `apps/gateway/src/routes/instances.routes.ts:590; apps/gateway/src/routes/crm.routes.ts; apps/web/src/app/crm/page.tsx`.

### 12. Flow configuration

The flow is saved to real APIs, but several node types require structured worker data (AI provider, webhook URL, condition, tag, assignee) that the node editor cannot fully configure.

Evidence: `apps/web/src/app/platform/page.tsx:79; apps/worker/src/sessions/session-manager.ts:2294`.

## Complete endpoint catalog

The companion `api-endpoints-inventory.csv` contains the same list with source locations. Parameters such as `:id` and `:instanceId` are placeholders.

### Authentication

- `POST /api/v1/auth/register` — `auth.routes.ts:7`
- `POST /api/v1/auth/login` — `auth.routes.ts:69`
- `GET /api/v1/auth/me` — `auth.routes.ts:137`

### WhatsApp instances and profile settings

- `PATCH /api/v1/instances/:id/delivery-settings` — `instances.routes.ts:18`
- `GET /api/v1/instances` — `instances.routes.ts:30`
- `POST /api/v1/instances` — `instances.routes.ts:62`
- `GET /api/v1/instances/:id` — `instances.routes.ts:109`
- `GET /api/v1/instances/:id/analytics` — `instances.routes.ts:141`
- `POST /api/v1/instances/:id/qr` — `instances.routes.ts:212`
- `POST /api/v1/instances/:id/restart` — `instances.routes.ts:249`
- `POST /api/v1/instances/:id/logout` — `instances.routes.ts:278`
- `PATCH /api/v1/instances/:id` — `instances.routes.ts:307`
- `DELETE /api/v1/instances/:id` — `instances.routes.ts:356`
- `GET /api/v1/instances/:id/warmup-stats` — `instances.routes.ts:391`
- `GET /api/v1/instances/:id/health` — `instances.routes.ts:418`
- `POST /api/v1/instances/:id/prune-keys` — `instances.routes.ts:465`
- `GET /api/v1/instances/:id/call-settings` — `instances.routes.ts:508`
- `PATCH /api/v1/instances/:id/call-settings` — `instances.routes.ts:535`
- `POST /api/v1/instances/:id/profile/picture` — `instances.routes.ts:590`
- `POST /api/v1/instances/:id/profile/status` — `instances.routes.ts:628`
- `POST /api/v1/instances/:id/contacts/info` — `instances.routes.ts:666`
- `POST /api/v1/instances/:id/contacts/avatars` — `instances.routes.ts:705`

### Messages, polls, locations and contact cards

- `POST /api/v1/instances/send` — `messages.routes.ts:41`
- `POST /api/v1/instances/:id/messages/text` — `messages.routes.ts:139`
- `POST /api/v1/instances/:id/messages/media` — `messages.routes.ts:235`
- `GET /api/v1/instances/:id/messages` — `messages.routes.ts:332`
- `POST /api/v1/instances/send-poll` — `messages.routes.ts:494`
- `POST /api/v1/instances/:id/messages/poll` — `messages.routes.ts:495`
- `POST /api/v1/instances/send-location` — `messages.routes.ts:595`
- `POST /api/v1/instances/:id/messages/location` — `messages.routes.ts:596`
- `POST /api/v1/instances/send-contact` — `messages.routes.ts:698`
- `POST /api/v1/instances/:id/messages/contact` — `messages.routes.ts:699`
- `POST /api/v1/messages/send` — `messages.routes.ts:41`
- `POST /api/v1/messages/:id/messages/text` — `messages.routes.ts:139`
- `POST /api/v1/messages/:id/messages/media` — `messages.routes.ts:235`
- `GET /api/v1/messages/:id/messages` — `messages.routes.ts:332`
- `POST /api/v1/messages/send-poll` — `messages.routes.ts:494`
- `POST /api/v1/messages/:id/messages/poll` — `messages.routes.ts:495`
- `POST /api/v1/messages/send-location` — `messages.routes.ts:595`
- `POST /api/v1/messages/:id/messages/location` — `messages.routes.ts:596`
- `POST /api/v1/messages/send-contact` — `messages.routes.ts:698`
- `POST /api/v1/messages/:id/messages/contact` — `messages.routes.ts:699`

### API-key management

- `GET /api/v1/api-keys` — `api-keys.routes.ts:10`
- `POST /api/v1/api-keys` — `api-keys.routes.ts:33`
- `DELETE /api/v1/api-keys/:id` — `api-keys.routes.ts:90`

### Webhook delivery logs and test

- `GET /api/v1/instances/:id/webhooks/deliveries` — `webhooks.routes.ts:9`
- `POST /api/v1/instances/:id/webhooks/test` — `webhooks.routes.ts:36`

### WhatsApp number checks

- `POST /api/v1/instances/:id/check-whatsapp` — `check-whatsapp.routes.ts:155`
- `POST /api/v1/instances/checkWhatsapp` — `check-whatsapp.routes.ts:204`
- `POST /api/v1/:id/check-whatsapp` — `check-whatsapp.routes.ts:155`
- `POST /api/v1/checkWhatsapp` — `check-whatsapp.routes.ts:204`

### Files, voice notes and stickers

- `POST /api/v1/instances/:id/messages/sticker` — `media.routes.ts:40`
- `POST /api/v1/instances/:id/send-file-by-url` — `media.routes.ts:153`
- `POST /api/v1/instances/sendFileByUrl` — `media.routes.ts:186`
- `POST /api/v1/instances/:id/send-voice` — `media.routes.ts:306`
- `POST /api/v1/instances/:id/send-voice-upload` — `media.routes.ts:332`
- `POST /api/v1/instances/sendVoice` — `media.routes.ts:378`
- `POST /api/v1/instances/:id/upload-file` — `media.routes.ts:498`
- `POST /api/v1/instances/uploadFile` — `media.routes.ts:556`
- `POST /api/v1/instances/:id/send-preuploaded` — `media.routes.ts:617`
- `POST /api/v1/:id/messages/sticker` — `media.routes.ts:40`
- `POST /api/v1/:id/send-file-by-url` — `media.routes.ts:153`
- `POST /api/v1/sendFileByUrl` — `media.routes.ts:186`
- `POST /api/v1/:id/send-voice` — `media.routes.ts:306`
- `POST /api/v1/:id/send-voice-upload` — `media.routes.ts:332`
- `POST /api/v1/sendVoice` — `media.routes.ts:378`
- `POST /api/v1/:id/upload-file` — `media.routes.ts:498`
- `POST /api/v1/uploadFile` — `media.routes.ts:556`
- `POST /api/v1/:id/send-preuploaded` — `media.routes.ts:617`

### Interactive buttons, CTA and lists

- `POST /api/v1/instances/:id/messages/interactive-buttons` — `interactive.routes.ts:107`
- `POST /api/v1/instances/sendButtons` — `interactive.routes.ts:143`
- `POST /api/v1/instances/:id/messages/cta-buttons` — `interactive.routes.ts:179`
- `POST /api/v1/instances/sendCtaButtons` — `interactive.routes.ts:215`
- `POST /api/v1/instances/:id/messages/interactive-list` — `interactive.routes.ts:251`
- `POST /api/v1/instances/sendList` — `interactive.routes.ts:288`
- `POST /api/v1/:id/messages/interactive-buttons` — `interactive.routes.ts:107`
- `POST /api/v1/sendButtons` — `interactive.routes.ts:143`
- `POST /api/v1/:id/messages/cta-buttons` — `interactive.routes.ts:179`
- `POST /api/v1/sendCtaButtons` — `interactive.routes.ts:215`
- `POST /api/v1/:id/messages/interactive-list` — `interactive.routes.ts:251`
- `POST /api/v1/sendList` — `interactive.routes.ts:288`

### Workspace analytics

- `GET /api/v1/analytics` — `analytics.routes.ts:8`
- `GET /api/v1/analytics/:id` — `analytics.routes.ts:115`

### CRM, contacts, campaigns, AI, team inbox

- `GET /api/v1/crm/contacts` — `crm.routes.ts:108`
- `POST /api/v1/crm/contacts` — `crm.routes.ts:133`
- `PUT /api/v1/crm/contacts/:id` — `crm.routes.ts:147`
- `DELETE /api/v1/crm/contacts/:id` — `crm.routes.ts:165`
- `POST /api/v1/crm/contacts/import` — `crm.routes.ts:172`
- `POST /api/v1/crm/contacts/merge` — `crm.routes.ts:192`
- `POST /api/v1/crm/contacts/bulk` — `crm.routes.ts:214`
- `GET /api/v1/crm/groups` — `crm.routes.ts:227`
- `POST /api/v1/crm/groups` — `crm.routes.ts:228`
- `DELETE /api/v1/crm/groups/:id` — `crm.routes.ts:229`
- `GET /api/v1/crm/templates` — `crm.routes.ts:232`
- `POST /api/v1/crm/templates` — `crm.routes.ts:233`
- `PUT /api/v1/crm/templates/:id` — `crm.routes.ts:238`
- `DELETE /api/v1/crm/templates/:id` — `crm.routes.ts:253`
- `POST /api/v1/crm/templates/:id/duplicate` — `crm.routes.ts:254`
- `GET /api/v1/crm/templates/:id/history` — `crm.routes.ts:255`
- `POST /api/v1/crm/templates/:id/preview` — `crm.routes.ts:256`
- `GET /api/v1/crm/campaigns` — `crm.routes.ts:259`
- `GET /api/v1/crm/campaigns/:id` — `crm.routes.ts:260`
- `POST /api/v1/crm/campaigns` — `crm.routes.ts:261`
- `POST /api/v1/crm/campaigns/:id/launch` — `crm.routes.ts:277`
- `POST /api/v1/crm/campaigns/:id/pause` — `crm.routes.ts:278`
- `POST /api/v1/crm/campaigns/:id/resume` — `crm.routes.ts:279`
- `POST /api/v1/crm/campaigns/:id/retry-failed` — `crm.routes.ts:280`
- `POST /api/v1/crm/campaigns/:id/duplicate` — `crm.routes.ts:281`
- `POST /api/v1/crm/campaigns/:id/test` — `crm.routes.ts:282`
- `GET /api/v1/crm/automations` — `crm.routes.ts:285`
- `POST /api/v1/crm/automations` — `crm.routes.ts:286`
- `PUT /api/v1/crm/automations/:id` — `crm.routes.ts:299`
- `DELETE /api/v1/crm/automations/:id` — `crm.routes.ts:307`
- `GET /api/v1/crm/automations/:id/runs` — `crm.routes.ts:308`
- `GET /api/v1/crm/ai-providers` — `crm.routes.ts:309`
- `POST /api/v1/crm/ai-providers` — `crm.routes.ts:310`
- `DELETE /api/v1/crm/ai-providers/:id` — `crm.routes.ts:311`
- `GET /api/v1/crm/knowledge-bases` — `crm.routes.ts:312`
- `POST /api/v1/crm/knowledge-bases` — `crm.routes.ts:313`
- `POST /api/v1/crm/knowledge-bases/:id/documents` — `crm.routes.ts:314`
- `POST /api/v1/crm/knowledge-bases/:id/index` — `crm.routes.ts:315`
- `POST /api/v1/crm/knowledge-bases/:id/search` — `crm.routes.ts:316`
- `DELETE /api/v1/crm/knowledge-bases/:id` — `crm.routes.ts:317`
- `GET /api/v1/crm/agent-tools` — `crm.routes.ts:319`
- `POST /api/v1/crm/agent-tools` — `crm.routes.ts:320`
- `PATCH /api/v1/crm/agent-tools/:id` — `crm.routes.ts:321`
- `DELETE /api/v1/crm/agent-tools/:id` — `crm.routes.ts:322`
- `GET /api/v1/crm/conversations` — `crm.routes.ts:325`
- `GET /api/v1/crm/conversations/:id/messages` — `crm.routes.ts:367`
- `PATCH /api/v1/crm/conversations/:id` — `crm.routes.ts:410`
- `POST /api/v1/crm/conversations/:id/notes` — `crm.routes.ts:420`
- `POST /api/v1/crm/conversations/:id/lock` — `crm.routes.ts:421`
- `DELETE /api/v1/crm/conversations/:id/lock` — `crm.routes.ts:422`
- `POST /api/v1/crm/conversations/:id/presence` — `crm.routes.ts:423`
- `GET /api/v1/crm/conversations/:id/presence` — `crm.routes.ts:424`
- `POST /api/v1/crm/conversations/:id/send` — `crm.routes.ts:425`
- `GET /api/v1/crm/team` — `crm.routes.ts:428`
- `POST /api/v1/crm/team` — `crm.routes.ts:429`
- `PATCH /api/v1/crm/team/:id` — `crm.routes.ts:430`
- `GET /api/v1/crm/team/performance` — `crm.routes.ts:431`

### External CRM / commerce integrations

- `GET /api/v1/crm/integrations/catalog` — `integrations.routes.ts:57`
- `GET /api/v1/crm/integrations` — `integrations.routes.ts:71`
- `POST /api/v1/crm/integrations` — `integrations.routes.ts:77`
- `PATCH /api/v1/crm/integrations/:id` — `integrations.routes.ts:92`
- `DELETE /api/v1/crm/integrations/:id` — `integrations.routes.ts:105`
- `GET /api/v1/crm/integrations/:id/deliveries` — `integrations.routes.ts:106`
- `POST /api/v1/crm/integrations/:id/rotate-token` — `integrations.routes.ts:108`
- `POST /api/v1/crm/integrations/:id/test` — `integrations.routes.ts:116`
- `POST /api/v1/crm/integrations/hooks/:id` — `integrations.routes.ts:137`

### Campaign and agent analytics

- `GET /api/v1/crm/analytics/agents` — `campaign-analytics.routes.ts:75`
- `GET /api/v1/crm/analytics/campaigns` — `campaign-analytics.routes.ts:99`
- `GET /api/v1/crm/analytics/campaigns/:id` — `campaign-analytics.routes.ts:112`
- `GET /api/v1/crm/analytics/campaigns/:id/export.csv` — `campaign-analytics.routes.ts:119`

### Bot flows

- `GET /api/v1/crm/flows` — `flows.routes.ts:7`
- `GET /api/v1/crm/flows/:id` — `flows.routes.ts:8`
- `POST /api/v1/crm/flows` — `flows.routes.ts:9`
- `PUT /api/v1/crm/flows/:id` — `flows.routes.ts:10`
- `POST /api/v1/crm/flows/:id/duplicate` — `flows.routes.ts:11`
- `DELETE /api/v1/crm/flows/:id` — `flows.routes.ts:12`

### WhatsApp Status

- `POST /api/v1/instances/:instanceId/status` — `status.routes.ts:33`
- `POST /api/v1/sendTextStatus` — `status.routes.ts:34`
- `POST /api/v1/sendMediaStatus` — `status.routes.ts:35`
- `POST /api/v1/sendVoiceStatus` — `status.routes.ts:36`
- `GET /api/v1/instances/:instanceId/status` — `status.routes.ts:37`
- `POST /api/v1/instances/:instanceId/status/:id/cancel` — `status.routes.ts:38`
- `DELETE /api/v1/instances/:instanceId/status/:id` — `status.routes.ts:40`
- `GET /api/v1/instances/:instanceId/status/:id/statistics` — `status.routes.ts:54`
- `GET /api/v1/instances/:instanceId/status-history/incoming` — `status.routes.ts:64`
- `GET /api/v1/instances/:instanceId/status-history/outgoing` — `status.routes.ts:70`
- `GET /api/v1/instances/:instanceId/status-analytics` — `status.routes.ts:76`

### History, synchronization, forwarding and downloads

- `GET /api/v1/instances/:instanceId/chats/:chatId/history` — `history.routes.ts:21`
- `POST /api/v1/instances/:instanceId/chats/:chatId/sync-history` — `history.routes.ts:30`
- `GET /api/v1/instances/:instanceId/messages/:messageId/download` — `history.routes.ts:39`
- `POST /api/v1/instances/:instanceId/messages/forward` — `history.routes.ts:49`

### Catalogs, products, collections and orders

- `GET /api/v1/commerce/catalogs` — `commerce.routes.ts:10`
- `POST /api/v1/commerce/catalogs` — `commerce.routes.ts:11`
- `PUT /api/v1/commerce/catalogs/:id` — `commerce.routes.ts:12`
- `DELETE /api/v1/commerce/catalogs/:id` — `commerce.routes.ts:13`
- `POST /api/v1/commerce/catalogs/:id/products` — `commerce.routes.ts:14`
- `PUT /api/v1/commerce/products/:id` — `commerce.routes.ts:15`
- `DELETE /api/v1/commerce/products/:id` — `commerce.routes.ts:16`
- `GET /api/v1/commerce/catalogs/:id/collections` — `commerce.routes.ts:19`
- `POST /api/v1/commerce/catalogs/:id/collections` — `commerce.routes.ts:26`
- `PUT /api/v1/commerce/catalogs/:catalogId/collections/:collectionId` — `commerce.routes.ts:42`
- `DELETE /api/v1/commerce/catalogs/:catalogId/collections/:collectionId` — `commerce.routes.ts:57`
- `POST /api/v1/commerce/catalogs/:id/collections/reorder` — `commerce.routes.ts:69`
- `POST /api/v1/commerce/catalogs/:id/sync/from-whatsapp` — `commerce.routes.ts:83`
- `POST /api/v1/commerce/catalogs/:id/sync/to-whatsapp` — `commerce.routes.ts:101`
- `POST /api/v1/commerce/catalogs/:id/send-product` — `commerce.routes.ts:113`
- `POST /api/v1/commerce/catalogs/:id/send-product-list` — `commerce.routes.ts:114`
- `GET /api/v1/commerce/orders` — `commerce.routes.ts:115`
- `PATCH /api/v1/commerce/orders/:id` — `commerce.routes.ts:125`

### Official Meta Cloud API accounts and templates

- `POST /api/v1/meta/instances` — `meta.routes.ts:39`
- `PATCH /api/v1/meta/instances/:id` — `meta.routes.ts:52`
- `POST /api/v1/meta/instances/:id/test` — `meta.routes.ts:65`
- `GET /api/v1/meta/instances/:id/templates` — `meta.routes.ts:73`
- `POST /api/v1/meta/instances/:id/templates` — `meta.routes.ts:81`
- `GET /api/v1/meta/webhook/:instanceId` — `meta.routes.ts:89`
- `POST /api/v1/meta/webhook/:instanceId` — `meta.routes.ts:96`

### Agency, reseller customers, quotas and billing

- `GET /api/v1/agencies/public/branding` — `agency.routes.ts:11`
- `GET /api/v1/agencies` — `agency.routes.ts:21`
- `POST /api/v1/agencies` — `agency.routes.ts:22`
- `PATCH /api/v1/agencies/:id` — `agency.routes.ts:28`
- `GET /api/v1/agencies/:id/customers` — `agency.routes.ts:34`
- `POST /api/v1/agencies/:id/customers` — `agency.routes.ts:44`
- `PATCH /api/v1/agencies/:agencyId/customers/:customerId` — `agency.routes.ts:53`
- `GET /api/v1/agencies/:agencyId/customers/:customerId/instances` — `agency.routes.ts:56`
- `POST /api/v1/agencies/:agencyId/customers/:customerId/instances` — `agency.routes.ts:62`
- `DELETE /api/v1/agencies/:agencyId/customers/:customerId/instances/:instanceId` — `agency.routes.ts:72`
- `GET /api/v1/agencies/:id/usage` — `agency.routes.ts:81`
- `POST /api/v1/agencies/:id/billing/checkout` — `agency.routes.ts:88`
- `POST /api/v1/agencies/billing/webhook/:provider` — `agency.routes.ts:107`

### Channel connectors and fallback rules

- `GET /api/v1/channels/connectors` — `channels.routes.ts:11`
- `POST /api/v1/channels/connectors` — `channels.routes.ts:12`
- `PATCH /api/v1/channels/connectors/:id` — `channels.routes.ts:13`
- `DELETE /api/v1/channels/connectors/:id` — `channels.routes.ts:14`
- `GET /api/v1/channels/fallback-rules` — `channels.routes.ts:15`
- `POST /api/v1/channels/fallback-rules` — `channels.routes.ts:16`
- `PATCH /api/v1/channels/fallback-rules/:id` — `channels.routes.ts:17`
- `DELETE /api/v1/channels/fallback-rules/:id` — `channels.routes.ts:18`
- `POST /api/v1/channels/telegram/:connectorId/:secret` — `channels.routes.ts:20`

### Outbound queues, call journal, synchronization and native contacts

- `GET /api/v1/operations/instances/:instanceId/queue` — `operations.routes.ts:37`
- `GET /api/v1/operations/instances/:instanceId/queue/count` — `operations.routes.ts:48`
- `POST /api/v1/operations/instances/:instanceId/queue/pause` — `operations.routes.ts:60`
- `POST /api/v1/operations/instances/:instanceId/queue/resume` — `operations.routes.ts:67`
- `DELETE /api/v1/operations/instances/:instanceId/queue` — `operations.routes.ts:74`
- `DELETE /api/v1/operations/instances/:instanceId/queue/:jobId` — `operations.routes.ts:84`
- `PATCH /api/v1/operations/instances/:instanceId/queue/:jobId/priority` — `operations.routes.ts:95`
- `POST /api/v1/operations/instances/:instanceId/queue/:messageId/retry` — `operations.routes.ts:106`
- `GET /api/v1/operations/instances/:instanceId/calls` — `operations.routes.ts:119`
- `GET /api/v1/operations/instances/:instanceId/calls/analytics` — `operations.routes.ts:126`
- `PATCH /api/v1/operations/instances/:instanceId/calls/:callId/callback` — `operations.routes.ts:136`
- `GET /api/v1/operations/instances/:instanceId/connection-timeline` — `operations.routes.ts:145`
- `GET /api/v1/operations/instances/:instanceId/sync` — `operations.routes.ts:151`
- `POST /api/v1/operations/instances/:instanceId/sync` — `operations.routes.ts:161`
- `POST /api/v1/operations/instances/:instanceId/native-contacts` — `operations.routes.ts:171`
- `PUT /api/v1/operations/instances/:instanceId/native-contacts/:jid` — `operations.routes.ts:179`
- `DELETE /api/v1/operations/instances/:instanceId/native-contacts/:jid` — `operations.routes.ts:186`
- `GET /api/v1/operations/instances/:instanceId/native-contacts/audit` — `operations.routes.ts:193`

### Events, simulation, signatures, OpenAPI, Postman, SDK and packages

- `GET /api/v1/developer/instances/:instanceId/events` — `developer.routes.ts:36`
- `POST /api/v1/developer/instances/:instanceId/events/simulate` — `developer.routes.ts:43`
- `POST /api/v1/developer/webhook-signature/debug` — `developer.routes.ts:55`
- `GET /api/v1/developer/openapi.json` — `developer.routes.ts:63`
- `GET /api/v1/developer/postman-collection.json` — `developer.routes.ts:74`
- `GET /api/v1/developer/sdk/:language` — `developer.routes.ts:107`
- `GET /api/v1/developer/integration-packages` — `developer.routes.ts:114`
- `GET /api/v1/developer/integration-packages/:packageId/download` — `developer.routes.ts:130`

### MCP JSON-RPC (8 tools behind one HTTP endpoint)

- `POST /api/v1/mcp` — `mcp.routes.ts:18`

### Account health, history and campaign safety settings

- `GET /api/v1/health/instances/:instanceId` — `account-health.routes.ts:11`
- `GET /api/v1/health/instances/:instanceId/history` — `account-health.routes.ts:17`
- `PATCH /api/v1/health/instances/:instanceId/settings` — `account-health.routes.ts:23`

### WhatsApp group administration

- `POST /api/v1/instances/:id/create-group` — `groups.routes.ts:99`
- `POST /api/v1/instances/createGroup` — `groups.routes.ts:100`
- `GET /api/v1/instances/:id/group-data` — `groups.routes.ts:145`
- `POST /api/v1/instances/:id/group-data` — `groups.routes.ts:146`
- `GET /api/v1/instances/getGroupData` — `groups.routes.ts:147`
- `POST /api/v1/instances/getGroupData` — `groups.routes.ts:148`
- `POST /api/v1/instances/:id/add-participant` — `groups.routes.ts:208`
- `POST /api/v1/instances/addGroupParticipant` — `groups.routes.ts:209`
- `POST /api/v1/instances/:id/remove-participant` — `groups.routes.ts:269`
- `POST /api/v1/instances/removeGroupParticipant` — `groups.routes.ts:270`
- `POST /api/v1/instances/:id/set-admin` — `groups.routes.ts:329`
- `POST /api/v1/instances/setGroupAdmin` — `groups.routes.ts:330`
- `POST /api/v1/instances/:id/remove-admin` — `groups.routes.ts:389`
- `POST /api/v1/instances/removeGroupAdmin` — `groups.routes.ts:390`
- `GET /api/v1/instances/:id/invite-link` — `groups.routes.ts:435`
- `POST /api/v1/instances/:id/invite-link` — `groups.routes.ts:436`
- `GET /api/v1/instances/getGroupInviteLink` — `groups.routes.ts:437`
- `POST /api/v1/instances/getGroupInviteLink` — `groups.routes.ts:438`
- `POST /api/v1/instances/:id/leave-group` — `groups.routes.ts:483`
- `POST /api/v1/instances/leaveGroup` — `groups.routes.ts:484`
- `POST /api/v1/:id/create-group` — `groups.routes.ts:99`
- `POST /api/v1/createGroup` — `groups.routes.ts:100`
- `GET /api/v1/:id/group-data` — `groups.routes.ts:145`
- `POST /api/v1/:id/group-data` — `groups.routes.ts:146`
- `GET /api/v1/getGroupData` — `groups.routes.ts:147`
- `POST /api/v1/getGroupData` — `groups.routes.ts:148`
- `POST /api/v1/:id/add-participant` — `groups.routes.ts:208`
- `POST /api/v1/addGroupParticipant` — `groups.routes.ts:209`
- `POST /api/v1/:id/remove-participant` — `groups.routes.ts:269`
- `POST /api/v1/removeGroupParticipant` — `groups.routes.ts:270`
- `POST /api/v1/:id/set-admin` — `groups.routes.ts:329`
- `POST /api/v1/setGroupAdmin` — `groups.routes.ts:330`
- `POST /api/v1/:id/remove-admin` — `groups.routes.ts:389`
- `POST /api/v1/removeGroupAdmin` — `groups.routes.ts:390`
- `GET /api/v1/:id/invite-link` — `groups.routes.ts:435`
- `POST /api/v1/:id/invite-link` — `groups.routes.ts:436`
- `GET /api/v1/getGroupInviteLink` — `groups.routes.ts:437`
- `POST /api/v1/getGroupInviteLink` — `groups.routes.ts:438`
- `POST /api/v1/:id/leave-group` — `groups.routes.ts:483`
- `POST /api/v1/leaveGroup` — `groups.routes.ts:484`

### Pairing, reactions, message edits/deletes, read receipts and chat actions

- `POST /api/v1/instances/:id/pairing-code` — `message-control.routes.ts:108`
- `POST /api/v1/instances/getPairingCode` — `message-control.routes.ts:109`
- `POST /api/v1/instances/:id/send-reaction` — `message-control.routes.ts:155`
- `POST /api/v1/instances/sendReaction` — `message-control.routes.ts:156`
- `POST /api/v1/instances/:id/delete-message` — `message-control.routes.ts:201`
- `POST /api/v1/instances/deleteMessage` — `message-control.routes.ts:202`
- `POST /api/v1/instances/:id/edit-message` — `message-control.routes.ts:248`
- `POST /api/v1/instances/editMessage` — `message-control.routes.ts:249`
- `POST /api/v1/instances/:id/read-chat` — `message-control.routes.ts:294`
- `POST /api/v1/instances/readChat` — `message-control.routes.ts:295`
- `POST /api/v1/instances/:id/chats/archive` — `message-control.routes.ts:333`
- `POST /api/v1/instances/chats/archive` — `message-control.routes.ts:334`
- `POST /api/v1/instances/archiveChat` — `message-control.routes.ts:335`
- `POST /api/v1/instances/:id/chats/pin` — `message-control.routes.ts:373`
- `POST /api/v1/instances/chats/pin` — `message-control.routes.ts:374`
- `POST /api/v1/instances/pinChat` — `message-control.routes.ts:375`
- `POST /api/v1/instances/:id/chats/mute` — `message-control.routes.ts:413`
- `POST /api/v1/instances/chats/mute` — `message-control.routes.ts:414`
- `POST /api/v1/instances/muteChat` — `message-control.routes.ts:415`
- `POST /api/v1/instances/:id/chats/clear` — `message-control.routes.ts:452`
- `POST /api/v1/instances/chats/clear` — `message-control.routes.ts:453`
- `POST /api/v1/instances/clearChat` — `message-control.routes.ts:454`
- `POST /api/v1/instances/:id/chats/delete` — `message-control.routes.ts:491`
- `POST /api/v1/instances/chats/delete` — `message-control.routes.ts:492`
- `POST /api/v1/instances/deleteChat` — `message-control.routes.ts:493`
- `POST /api/v1/instances/unarchiveChat` — `message-control.routes.ts:498`
- `POST /api/v1/instances/unpinChat` — `message-control.routes.ts:513`
- `POST /api/v1/instances/unmuteChat` — `message-control.routes.ts:528`
- `POST /api/v1/:id/pairing-code` — `message-control.routes.ts:108`
- `POST /api/v1/getPairingCode` — `message-control.routes.ts:109`
- `POST /api/v1/:id/send-reaction` — `message-control.routes.ts:155`
- `POST /api/v1/sendReaction` — `message-control.routes.ts:156`
- `POST /api/v1/:id/delete-message` — `message-control.routes.ts:201`
- `POST /api/v1/deleteMessage` — `message-control.routes.ts:202`
- `POST /api/v1/:id/edit-message` — `message-control.routes.ts:248`
- `POST /api/v1/editMessage` — `message-control.routes.ts:249`
- `POST /api/v1/:id/read-chat` — `message-control.routes.ts:294`
- `POST /api/v1/readChat` — `message-control.routes.ts:295`
- `POST /api/v1/:id/chats/archive` — `message-control.routes.ts:333`
- `POST /api/v1/chats/archive` — `message-control.routes.ts:334`
- `POST /api/v1/archiveChat` — `message-control.routes.ts:335`
- `POST /api/v1/:id/chats/pin` — `message-control.routes.ts:373`
- `POST /api/v1/chats/pin` — `message-control.routes.ts:374`
- `POST /api/v1/pinChat` — `message-control.routes.ts:375`
- `POST /api/v1/:id/chats/mute` — `message-control.routes.ts:413`
- `POST /api/v1/chats/mute` — `message-control.routes.ts:414`
- `POST /api/v1/muteChat` — `message-control.routes.ts:415`
- `POST /api/v1/:id/chats/clear` — `message-control.routes.ts:452`
- `POST /api/v1/chats/clear` — `message-control.routes.ts:453`
- `POST /api/v1/clearChat` — `message-control.routes.ts:454`
- `POST /api/v1/:id/chats/delete` — `message-control.routes.ts:491`
- `POST /api/v1/chats/delete` — `message-control.routes.ts:492`
- `POST /api/v1/deleteChat` — `message-control.routes.ts:493`
- `POST /api/v1/unarchiveChat` — `message-control.routes.ts:498`
- `POST /api/v1/unpinChat` — `message-control.routes.ts:513`
- `POST /api/v1/unmuteChat` — `message-control.routes.ts:528`
- `POST /:id/pairing-code` — `message-control.routes.ts:108`
- `POST /getPairingCode` — `message-control.routes.ts:109`
- `POST /:id/send-reaction` — `message-control.routes.ts:155`
- `POST /sendReaction` — `message-control.routes.ts:156`
- `POST /:id/delete-message` — `message-control.routes.ts:201`
- `POST /deleteMessage` — `message-control.routes.ts:202`
- `POST /:id/edit-message` — `message-control.routes.ts:248`
- `POST /editMessage` — `message-control.routes.ts:249`
- `POST /:id/read-chat` — `message-control.routes.ts:294`
- `POST /readChat` — `message-control.routes.ts:295`
- `POST /:id/chats/archive` — `message-control.routes.ts:333`
- `POST /chats/archive` — `message-control.routes.ts:334`
- `POST /archiveChat` — `message-control.routes.ts:335`
- `POST /:id/chats/pin` — `message-control.routes.ts:373`
- `POST /chats/pin` — `message-control.routes.ts:374`
- `POST /pinChat` — `message-control.routes.ts:375`
- `POST /:id/chats/mute` — `message-control.routes.ts:413`
- `POST /chats/mute` — `message-control.routes.ts:414`
- `POST /muteChat` — `message-control.routes.ts:415`
- `POST /:id/chats/clear` — `message-control.routes.ts:452`
- `POST /chats/clear` — `message-control.routes.ts:453`
- `POST /clearChat` — `message-control.routes.ts:454`
- `POST /:id/chats/delete` — `message-control.routes.ts:491`
- `POST /chats/delete` — `message-control.routes.ts:492`
- `POST /deleteChat` — `message-control.routes.ts:493`
- `POST /unarchiveChat` — `message-control.routes.ts:498`
- `POST /unpinChat` — `message-control.routes.ts:513`
- `POST /unmuteChat` — `message-control.routes.ts:528`

### Green API compatibility

- `GET /waInstance:idInstance/getStateInstance/:token` — `green-api-compat.routes.ts:329`
- `GET /waInstance:idInstance/getDeviceInfo/:token` — `green-api-compat.routes.ts:350`
- `GET /waInstance:idInstance/getSettings/:token` — `green-api-compat.routes.ts:368`
- `POST /waInstance:idInstance/setSettings/:token` — `green-api-compat.routes.ts:390`
- `POST /waInstance:idInstance/sendMessage/:token` — `green-api-compat.routes.ts:410`
- `POST /waInstance:idInstance/sendFileByUrl/:token` — `green-api-compat.routes.ts:474`
- `POST /waInstance:idInstance/sendButtons/:token` — `green-api-compat.routes.ts:549`
- `POST /waInstance:idInstance/sendListMessage/:token` — `green-api-compat.routes.ts:629`
- `POST /waInstance:idInstance/sendPoll/:token` — `green-api-compat.routes.ts:719`
- `POST /waInstance:idInstance/sendLocation/:token` — `green-api-compat.routes.ts:799`
- `POST /waInstance:idInstance/sendContact/:token` — `green-api-compat.routes.ts:885`
- `POST /waInstance:idInstance/setProfilePicture/:token` — `green-api-compat.routes.ts:972`
- `POST /waInstance:idInstance/setProfileStatus/:token` — `green-api-compat.routes.ts:995`
- `POST /waInstance:idInstance/getContactInfo/:token` — `green-api-compat.routes.ts:1052`
- `GET /waInstance:idInstance/getContactInfo/:token` — `green-api-compat.routes.ts:1053`
- `POST /waInstance:idInstance/checkWhatsapp/:token` — `green-api-compat.routes.ts:1056`
- `GET /waInstance:idInstance/qr/:token` — `green-api-compat.routes.ts:1085`
- `POST /waInstance:idInstance/reboot/:token` — `green-api-compat.routes.ts:1099`
- `POST /waInstance:idInstance/logout/:token` — `green-api-compat.routes.ts:1114`
- `GET /waInstance:idInstance/lastIncomingMessages/:token` — `green-api-compat.routes.ts:1130`
- `GET /waInstance:idInstance/lastOutgoingMessages/:token` — `green-api-compat.routes.ts:1160`
- `GET /waInstance:idInstance/receiveNotification/:token` — `green-api-compat.routes.ts:1192`
- `DELETE /waInstance:idInstance/deleteNotification/:token/:receiptId` — `green-api-compat.routes.ts:1214`
- `POST /waInstance:idInstance/createGroup/:token` — `green-api-compat.routes.ts:1239`
- `POST /waInstance:idInstance/getGroupData/:token` — `green-api-compat.routes.ts:1299`
- `GET /waInstance:idInstance/getGroupData/:token` — `green-api-compat.routes.ts:1300`
- `POST /waInstance:idInstance/addGroupParticipant/:token` — `green-api-compat.routes.ts:1303`
- `POST /waInstance:idInstance/removeGroupParticipant/:token` — `green-api-compat.routes.ts:1340`
- `POST /waInstance:idInstance/setGroupAdmin/:token` — `green-api-compat.routes.ts:1377`
- `POST /waInstance:idInstance/removeGroupAdmin/:token` — `green-api-compat.routes.ts:1413`
- `POST /waInstance:idInstance/getGroupInviteLink/:token` — `green-api-compat.routes.ts:1476`
- `GET /waInstance:idInstance/getGroupInviteLink/:token` — `green-api-compat.routes.ts:1477`
- `POST /waInstance:idInstance/leaveGroup/:token` — `green-api-compat.routes.ts:1480`
- `POST /waInstance:idInstance/getPairingCode/:token` — `green-api-compat.routes.ts:1515`
- `POST /waInstance:idInstance/sendReaction/:token` — `green-api-compat.routes.ts:1546`
- `POST /waInstance:idInstance/deleteMessage/:token` — `green-api-compat.routes.ts:1578`
- `POST /waInstance:idInstance/editMessage/:token` — `green-api-compat.routes.ts:1609`
- `POST /waInstance:idInstance/readChat/:token` — `green-api-compat.routes.ts:1642`
- `POST /waInstance:idInstance/archiveChat/:token` — `green-api-compat.routes.ts:1674`
- `POST /waInstance:idInstance/unarchiveChat/:token` — `green-api-compat.routes.ts:1694`
- `POST /waInstance:idInstance/pinChat/:token` — `green-api-compat.routes.ts:1715`
- `POST /waInstance:idInstance/unpinChat/:token` — `green-api-compat.routes.ts:1735`
- `POST /waInstance:idInstance/muteChat/:token` — `green-api-compat.routes.ts:1756`
- `POST /waInstance:idInstance/unmuteChat/:token` — `green-api-compat.routes.ts:1779`
- `POST /waInstance:idInstance/clearChat/:token` — `green-api-compat.routes.ts:1800`
- `POST /waInstance:idInstance/deleteChat/:token` — `green-api-compat.routes.ts:1820`
- `POST /waInstance:idInstance/updateGroupName/:token` — `green-api-compat.routes.ts:1842`
- `POST /waInstance:idInstance/setGroupPicture/:token` — `green-api-compat.routes.ts:1873`
- `POST /waInstance:idInstance/updateGroupSettings/:token` — `green-api-compat.routes.ts:1905`
- `GET /waInstance:idInstance/getContacts/:token` — `green-api-compat.routes.ts:2021`
- `POST /waInstance:idInstance/getContacts/:token` — `green-api-compat.routes.ts:2025`
- `GET /waInstance:idInstance/getChats/:token` — `green-api-compat.routes.ts:2189`
- `POST /waInstance:idInstance/getChats/:token` — `green-api-compat.routes.ts:2193`
- `POST /waInstance:idInstance/getAvatar/:token` — `green-api-compat.routes.ts:2199`
- `POST /waInstance:idInstance/sendTyping/:token` — `green-api-compat.routes.ts:2231`
- `POST /waInstance:idInstance/stopTyping/:token` — `green-api-compat.routes.ts:2262`
- `POST /waInstance:idInstance/setDisappearingChatMessages/:token` — `green-api-compat.routes.ts:2292`
- `POST /waInstance:idInstance/downloadFile/:token` — `green-api-compat.routes.ts:2326`
- `POST /waInstance:idInstance/forwardMessages/:token` — `green-api-compat.routes.ts:2405`
- `POST /waInstance:idInstance/updateApiToken/:token` — `green-api-compat.routes.ts:2439`
- `GET /waInstance:idInstance/getWaSettings/:token` — `green-api-compat.routes.ts:2519`
- `GET /waInstance:idInstance/getStateInstanceHistory/:token` — `green-api-compat.routes.ts:2551`
- `GET /waInstance:idInstance/showMessagesQueue/:token` — `green-api-compat.routes.ts:2557`
- `GET /waInstance:idInstance/getMessagesQueueCount/:token` — `green-api-compat.routes.ts:2563`
- `DELETE /waInstance:idInstance/clearMessagesQueue/:token` — `green-api-compat.routes.ts:2569`
- `GET /waInstance:idInstance/lastIncomingCalls/:token` — `green-api-compat.routes.ts:2584`
- `POST /waInstance:idInstance/lastIncomingCalls/:token` — `green-api-compat.routes.ts:2585`
- `GET /waInstance:idInstance/lastOutgoingCalls/:token` — `green-api-compat.routes.ts:2586`
- `POST /waInstance:idInstance/lastOutgoingCalls/:token` — `green-api-compat.routes.ts:2587`
- `POST /waInstance:idInstance/sendVoiceStatus/:token` — `green-api-compat.routes.ts:2589`
- `DELETE /waInstance:idInstance/deleteStatus/:token` — `green-api-compat.routes.ts:2602`
- `GET /waInstance:idInstance/getStatusStatistic/:token` — `green-api-compat.routes.ts:2613`
- `GET /waInstance:idInstance/getIncomingStatuses/:token` — `green-api-compat.routes.ts:2625`
- `GET /waInstance:idInstance/getOutgoingStatuses/:token` — `green-api-compat.routes.ts:2626`
- `POST /waInstance:idInstance/addContact/:token` — `green-api-compat.routes.ts:2628`
- `POST /waInstance:idInstance/editContact/:token` — `green-api-compat.routes.ts:2633`
- `DELETE /waInstance:idInstance/deleteContact/:token` — `green-api-compat.routes.ts:2638`

### Gateway health

- `GET /health` — `app.ts:95`

