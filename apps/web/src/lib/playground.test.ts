import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { apiBaseUrl, buildRequest, requestExample } from './playground';

test('generated Node request preserves quoted, multiline and Unicode payloads', async () => {
  const body = { to: '923001234567', text: 'It\'s "ready"\\path\nاردو 👋', caption: '$(echo example)' };
  const source = requestExample('node', 'https://example.test/api/v1/instances/abc/messages/text', 'POST', body);
  let captured: { url: string; init: { headers: Record<string, string>; body: string } } | undefined;
  await runInNewContext('(async () => { ' + source + ' })()', {
    process: { env: { GAREEN_API_KEY: 'test-key-only' } }, console: { log() {} },
    fetch: async (url: string, init: { headers: Record<string, string>; body: string }) => { captured = { url, init }; return { status: 202, json: async () => ({ success: true }) }; },
  });
  assert.equal(captured?.url, 'https://example.test/api/v1/instances/abc/messages/text');
  assert.deepEqual(JSON.parse(captured!.init.body), body);
  assert.equal(captured!.init.headers['x-api-key'], 'test-key-only');
  assert.ok(!source.includes('test-key-only'));
});

test('cURL protects apostrophes and command-like user text with shell quoting', () => {
  const source = requestExample('curl', 'https://example.test/api', 'POST', { text: "don't $(echo demo) `example`" });
  assert.ok(source.includes("don'\\''t $(echo demo) `example`"));
  assert.ok(source.includes('--header "x-api-key: $GAREEN_API_KEY"'));
  assert.equal(source.split(' \\\n').length, 4);
});

test('read requests do not include a body and encode instance paths', async () => {
  const request = buildRequest('instance', 'a/b?c', { text: 'must not be sent' });
  assert.equal(request.path, '/instances/a%2Fb%3Fc');
  assert.equal(request.body, undefined);
  let init: Record<string, unknown> | undefined;
  await runInNewContext('(async () => { ' + requestExample('node', 'https://example.test' + request.path, 'GET') + ' })()', {
    process: { env: { GAREEN_API_KEY: 'test' } }, console: { log() {} },
    fetch: async (_url: string, options: Record<string, unknown>) => { init = options; return { status: 200, json: async () => ({}) }; },
  });
  assert.ok(init && !('body' in init));
});

test('request URLs honor configured relative and absolute gateway locations', () => {
  assert.equal(apiBaseUrl('/api/v1/', 'https://console.example.test'), 'https://console.example.test/api/v1');
  assert.equal(apiBaseUrl('https://gateway.example.test/api/v1/', 'https://console.example.test'), 'https://gateway.example.test/api/v1');
  assert.equal(buildRequest('messages', 'abc', { page: '2', limit: '20' }).path, '/instances/abc/messages?limit=20&page=2');
});
