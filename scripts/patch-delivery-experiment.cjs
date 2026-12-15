// Narrow, reproducible Baileys hook. Transport ACKs and decryption are unchanged.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const file = path.join(root, 'node_modules/@whiskeysockets/baileys/lib/Socket/messages-recv.js');
const source = fs.readFileSync(file, 'utf8');
const marker = '// GAREEN_DELIVERY_EXPERIMENT_V1';
if (!source.includes(marker)) {
  const original = '                        await sendReceipt(msg.key.remoteJid, participant, [msg.key.id], type);';
  if (source.split(original).length !== 2) throw new Error('Baileys receipt code changed; inspect before enabling experiment');
  const replacement = `${marker}
                        let deferDelivery = false;
                        if (!msg.key.fromMe && (type === undefined || type === 'inactive') && config.gareenDeferDeliveryReceipt) {
                            try {
                                deferDelivery = await config.gareenDeferDeliveryReceipt({ message: msg, attrs: node.attrs, participant, type });
                            } catch (error) {
                                logger.warn({ error }, 'Delivery experiment failed; sending receipt normally');
                            }
                        }
                        if (!deferDelivery) {
                            await sendReceipt(msg.key.remoteJid, participant, [msg.key.id], type);
                        }`;
  fs.writeFileSync(file, source.replace(original, replacement));
  console.log('Baileys delivery experiment hook installed');
} else console.log('Baileys delivery experiment hook already installed');

// A live upsert starts a buffer but this installed version never releases its
// own buffer. Preserve externally owned history-sync buffering and nested work.
const bufferFile = path.join(root, 'node_modules/@whiskeysockets/baileys/lib/Utils/event-buffer.js');
const bufferSource = fs.readFileSync(bufferFile, 'utf8');
const bufferMarker = '// GAREEN_OWNED_EVENT_BUFFER_V1';
if (!bufferSource.includes(bufferMarker)) {
  const original = `            return async (...args) => {
                buffer();
                try {
                    return await work(...args);
                }
                finally {
                    // Flushing is now controlled centrally by the state machine.
                }
            };`;
  if (bufferSource.split(original).length !== 2) throw new Error('Baileys buffer code changed; inspect before applying fix');
  const replacement = `            return async (...args) => {
                ${bufferMarker}
                const ownsBuffer = !isBuffering;
                buffer();
                try {
                    return await work(...args);
                }
                finally {
                    if (ownsBuffer) flush();
                }
            };`;
  fs.writeFileSync(bufferFile, bufferSource.replace(original, replacement));
  console.log('Baileys owned event-buffer flush fix installed');
}

// Baileys decodes PN<->LID aliases from HistorySync but drops them while
// shaping the messaging-history.set event. Preserve them for the application's
// durable identity store.
const historyFile = path.join(root, 'node_modules/@whiskeysockets/baileys/lib/Utils/history.js');
const historySource = fs.readFileSync(historyFile, 'utf8');
const historyMarker = '// GAREEN_HISTORY_LID_MAPPINGS_V1';
if (!historySource.includes(historyMarker)) {
  const original = `        progress: item.progress
    };`;
  if (historySource.split(original).length !== 2) throw new Error('Baileys history shape changed; inspect before applying LID mapping fix');
  const replacement = `        progress: item.progress,
        ${historyMarker}
        phoneNumberToLidMappings: item.phoneNumberToLidMappings || []
    };`;
  fs.writeFileSync(historyFile, historySource.replace(original, replacement));
  console.log('Baileys history LID mapping preservation installed');
}
