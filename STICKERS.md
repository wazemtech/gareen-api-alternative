Sticker sending (BAILEYS instances)
=================================

POST /api/v1/instances/:id/messages/sticker
Authenticate with your existing project X-API-Key or bearer authentication.
Body: { "to": "923000000000", "mediaUrl": "https://example.com/sticker.png" }
Alternatively supply mediaBase64 (raw base64 without a data URI prefix).
Provide exactly one source. The file must be accessible to the worker.
The existing /:id/messages/media endpoint also accepts type: "STICKER" with mediaUrl.

PNG/JPEG/WebP input is converted to a static 512x512 WebP with transparent padding,
preserved alpha and a maximum size of 100 KB. Animated input uses the first frame.
The worker sends a Baileys sticker payload and checks for stickerMessage in the result.
202 QUEUED means accepted for processing, not delivered. Inspect message history/status
for SENT / DELIVERED / FAILED. Normal warm-up quotas and queue pacing still apply.
Ordinary IMAGE requests and WebP file uploads remain images.

Deployment: generate Prisma client, apply the additive enum update to the target
database, build and restart gateway/worker:

    npm run db:generate
    npx prisma db execute --schema packages/database/prisma/schema.prisma --file packages/database/prisma/add-sticker.sql
    npm run build:packages
    npm run build:worker
    npm run build:gateway

For a folder of 93 PNGs, use scripts/send-stickers.ps1 with -Folder, -BaseUrl,
-InstanceId, -To and -ApiKey for THIS project (not Green API cloud credentials).
It queues files sequentially and writes sticker-queue-results.csv. Stop on failure;
do not blindly rerun the entire folder, as previously queued items may already send.

Tests:
    node --import tsx --test apps/worker/src/utils/sticker-transcoder.test.ts apps/gateway/tests/sticker.test.ts
