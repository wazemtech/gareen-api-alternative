Single tick until reply (experimental)
======================================

Instances dashboard: each BAILEYS instance has a Single tick until reply switch.
The setting persists in PostgreSQL (instances.holdDeliveryUntilReply), defaults
false, and is account-owner scoped. PATCH /api/v1/instances/:id/delivery-settings
accepts { "holdDeliveryUntilReply": true | false }. META_CLOUD is rejected.

Incoming direct-chat user messages have normal delivery receipts held in Redis
hash delivery:held:<instanceId>. Groups, broadcasts, own messages, protocol-only
traffic, transport ACKs, decryption and history synchronization remain normal.
No message plaintext is stored in the hold record. Phone-number metadata and LID
are retained to match a reply to the correct chat. Receipts persist across worker
restarts without TTL and are deleted only after successful receipt transmission.

A successful outbound queue reply releases the receipt snapshot held before that
reply. Reply failures retain receipts. Receipt failures never retry the reply.
READ_CHAT is rejected while receipts are held for that chat. Other receiver-side
linked devices or the primary phone can independently deliver/read a message.
Keep those devices offline to retain single ticks. UI/DB DELIVERED for an inbound
message describes local ingestion, not whether its sender has received a receipt.

Switching off releases all pending receipts on the next worker reconciliation
(approximately five seconds when connected). Disconnected instances retain receipts
until the socket reconnects. No worker restart is needed for setting changes.
Experimental environment variables are retired; only the saved DB flag is used.

A live text test confirmed receipt hold with single tick and double tick after
reply. Media support shares the receipt path and is covered by unit tests but has
not been independently verified with sender-side live media tests.

Dependency hook: scripts/patch-delivery-experiment.cjs installs a fail-checked
Baileys receive hook and the owned event-buffer fix. Worker prebuild/predev/prestart
apply it. Run it explicitly if launching built JS after reinstalling dependencies.
Docker worker build copies scripts and applies the hook before building.

Migration: packages/database/prisma/add-delivery-hold.sql; regenerate Prisma client
and build gateway/worker after schema changes.

Checks:
node --import tsx --test apps/worker/src/services/delivery-experiment.test.ts
node --test scripts/test-event-buffer.mjs
