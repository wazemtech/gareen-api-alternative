WhatsApp UI integration
=======================

Source components were copied from WHATSAPP WEB/whatsapp-web-ui/src/components
into apps/web/src/components/whatsapp, then edited for real data and callbacks.
Source files remain untouched. The clone's extracted stylesheets and custom CSS
are scoped under #wa-integrated; images are namespaced under /whatsapp/images.

Live Chat & Logs (/chat) uses the authenticated instance selector, message history,
CRM conversation/contact names, Socket.io notifications plus a five-second refresh,
and actual queue/delivery status. Older messages load in 500-record pages. The Logs
tab uses the same records and selected instance. No seeded chats, fake auto replies,
simulated delivery ticks or simulated call/settings modals are mounted.

Text, file/media uploads, browser microphone recording (WebM -> worker Opus/PTT),
and explicit sticker upload use existing gateway endpoints. Incoming media downloads
use authenticated blob requests. Audio/video controls play actual downloaded media.
Missing media remains labelled rather than using sample files. Draft text survives
a failed send. Archive, mute, pin, clear and delete call the real message-control
API; destructive chat actions request browser confirmation. Other unsupported menu
actions show an availability message or link to dedicated app tools.

Opening a chat does not automatically send a read receipt, preserving the
Single tick until reply flow. Online status is never inferred from a loaded contact.
Unread badges reflect loaded inbound database rows whose status is not READ;
they are not a full WhatsApp native unread-counter synchronization.

Sender-side media receipt behavior, browser microphone permissions, full visual
comparison and live send tests from the new UI still require a browser session.
Local browser automation was disabled in Work settings during implementation.

Checks: npx.cmd tsc --noEmit -p apps/web/tsconfig.json
node --import tsx --test apps/web/tests/whatsapp-ui.test.tsx
npm.cmd run build:web
