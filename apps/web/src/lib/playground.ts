export type MethodId = 'instances' | 'instance' | 'messages' | 'webhooks' | 'text' | 'media';
export type Language = 'curl' | 'node' | 'python';
export type RequestFields = Record<string, string>;
export const methods = [
  { id: 'instances', group: 'Connections', title: 'List instances', verb: 'GET', scope: 'instances:manage', needsInstance: false, description: 'List the WhatsApp accounts available to the authenticated user.' },
  { id: 'instance', group: 'Connections', title: 'Get instance', verb: 'GET', scope: 'instances:manage', needsInstance: true, description: 'Read connection details and settings for one account.' },
  { id: 'messages', group: 'Activity', title: 'List messages', verb: 'GET', scope: 'messages:read', needsInstance: true, description: 'Read paginated inbound and outbound message logs.' },
  { id: 'webhooks', group: 'Activity', title: 'Webhook deliveries', verb: 'GET', scope: 'webhooks:manage', needsInstance: true, description: 'Read the most recent webhook delivery attempts.' },
  { id: 'text', group: 'Messaging', title: 'Send text', verb: 'POST', scope: 'messages:send', needsInstance: true, description: 'Queue a text message to a real WhatsApp recipient.' },
  { id: 'media', group: 'Messaging', title: 'Send media by URL', verb: 'POST', scope: 'messages:send', needsInstance: true, description: 'Queue an image, video, audio file, document or sticker from a URL.' },
] as const;

export function buildRequest(method: MethodId, instanceId: string, fields: RequestFields) {
  const root = '/instances/' + encodeURIComponent(instanceId || 'INSTANCE_ID');
  switch (method) {
    case 'instances': return { path: '/instances', body: undefined };
    case 'instance': return { path: root, body: undefined };
    case 'messages': return { path: root + '/messages?' + new URLSearchParams({ limit: fields.limit || '20', page: fields.page || '1' }).toString(), body: undefined };
    case 'webhooks': return { path: root + '/webhooks/deliveries', body: undefined };
    case 'text': return { path: root + '/messages/text', body: { to: fields.to?.trim() || '', text: fields.text || '', ...(fields.replyToMessageId?.trim() ? { replyToMessageId: fields.replyToMessageId.trim() } : {}) } };
    case 'media': return { path: root + '/messages/media', body: { to: fields.to?.trim() || '', type: fields.type || 'IMAGE', mediaUrl: fields.mediaUrl?.trim() || '', ...(fields.caption ? { caption: fields.caption } : {}), ...(fields.fileName?.trim() ? { fileName: fields.fileName.trim() } : {}) } };
  }
}

// Examples use environment variables; a pasted key is never included in copied code.
export function requestExample(language: Language, url: string, verb: string, body?: unknown) {
  const payload = body === undefined ? undefined : JSON.stringify(body, null, 2);
  const shellQuote = (value: string) => "'" + value.replace(/'/g, "'\\''") + "'";
  if (language === 'curl') return [
    'curl --request ' + verb + ' ' + shellQuote(url),
    '  --header "x-api-key: $GAREEN_API_KEY"',
    ...(payload ? ["  --header 'Content-Type: application/json'", '  --data-raw ' + shellQuote(payload)] : []),
  ].join(' \\\n');
  if (language === 'node') return [
    ...(payload ? ['const payload = ' + payload + ';', ''] : []),
    'const response = await fetch(' + JSON.stringify(url) + ', {',
    '  method: ' + JSON.stringify(verb) + ',',
    '  headers: {',
    '    "x-api-key": process.env.GAREEN_API_KEY' + (payload ? ',' : ''),
    ...(payload ? ['    "Content-Type": "application/json"'] : []),
    '  }' + (payload ? ',' : ''),
    ...(payload ? ['  body: JSON.stringify(payload)'] : []),
    '});',
    'console.log(response.status, await response.json());',
  ].join('\n');
  return [
    'import os', ...(payload ? ['import json'] : []), 'import requests', '',
    ...(payload ? ['payload = json.loads(' + JSON.stringify(payload) + ')', ''] : []),
    'response = requests.request(',
    '    ' + JSON.stringify(verb) + ', ' + JSON.stringify(url) + ',',
    '    headers={"x-api-key": os.environ["GAREEN_API_KEY"]},',
    ...(payload ? ['    json=payload,'] : []),
    '    timeout=30,', ')', 'print(response.status_code, response.text)',
  ].join('\n');
}

export function apiBaseUrl(configured: string, origin: string) {
  return new URL(configured, origin).href.replace(/\/$/, '');
}
