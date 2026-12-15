# Feature wiring implementation

This replaces the gap status in the earlier source audit. The current generated catalog contains 456 HTTP method/path combinations, including aliases and provider callbacks.

| Area | Implementation |
| --- | --- |
| External API keys | CRM, flows, analytics and integration management accept an `all`-scope key or dashboard JWT. Ownership filters remain in place. API-key lifecycle management remains dashboard-only. |
| Playground | Every registered operation is searchable by path/category. Path parameters, query JSON, additional headers, editable JSON payloads and multipart files are supported. No operation runs automatically. |
| API reference | Same source catalog as playground; OpenAPI and Postman downloads include every operation. Shared Zod request contracts are converted to JSON Schema where used. Ad hoc JSON handlers retain open schemas and server validation; examples are starting points. |
| Operations | Queue listing, pause/resume, priority, retry, cancellation/clear; health and warmup/history/settings; advanced calls journal, callback tasks, sync, native contacts and group administration request forms. |
| Developer tools | Event journal/simulation, signature debug, MCP request editor, SDK downloads and integration-package downloads. SDK text payloads and gateway port handling corrected. |
| Live chat | Reaction/edit/delete controls call real APIs. Deleted state and own reactions are reflected in stored message data. Contact details, poll/contact/location sends, group creation, favourite toggle, custom lists, export and chat-management actions are connected. Favourite/list labels use PostgreSQL conversation tags and survive refresh. |
| Media preview | Crop rectangle, 90-degree rotation and text rendering produce a new PNG File used by the actual upload/send flow. Canvas retains transparency and applies no background removal. |
| Status | Voice publishing, incoming/outgoing history, analytics, per-post statistics, cancellation and deletion controls. |
| Commerce | Catalog rename/delete, product editing/deletion, collection create/edit/delete/reorder, native WhatsApp import/push and operation results. |

## Limitation

Voice/video calling is **not implemented**. The installed linked-device transport has no outbound calling implementation. Its buttons are explicitly disabled with an explanation. Call history/callback management and incoming-call settings are separate supported features. Do not represent the call journal as live calling.

## Validation

- 17 automated tests passed: API-key access, ownership, revoked/narrow keys, Green compatibility authentication, persistent labels, full documentation coverage, SDK payload/downloads and request examples.
- Web, gateway and worker TypeScript checks passed.
- Six local pages returned HTTP 200.
- Authenticated read checks returned HTTP 200 for catalog, OpenAPI, Postman, packages, CRM contacts/flows/integrations/analytics, chat labels, queue and health history. All four package archives were available.
- No live WhatsApp sends, deletions or queue mutations were executed for validation.
- Browser visual verification was unavailable because local browser use is disabled in Work settings.

Regenerate both API catalogs and the CSV inventory with `npm.cmd run api:generate`. Gateway/web development and build hooks also regenerate them. The generator derives route registrations and mounted aliases from source; generated files should not be edited directly.
