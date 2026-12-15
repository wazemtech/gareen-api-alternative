import { apiCatalog } from '../generated/api-catalog.js';

export function buildOpenApi(origin: string) {
  const paths: Record<string, any> = {};
  for (const route of apiCatalog) {
    const parameters = [...route.path.matchAll(/:([A-Za-z]\w*)/g)].map(m => ({ name: m[1], in: 'path', required: true, schema: { type: 'string', ...(m[1] === 'token' ? { writeOnly: true } : {}) } }));
    const url = route.path.replace(/:([A-Za-z]\w*)/g, '{$1}');
    const content = route.multipart ? { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } }, required: ['file'], additionalProperties: true } } } : { 'application/json': { schema: route.schema, example: route.example } };
    (paths[url] ||= {})[route.method.toLowerCase()] = {
      operationId: route.method.toLowerCase() + '_' + url.replace(/[^\w]+/g, '_'),
      tags: [route.group], summary: route.method + ' ' + route.path,
      description: `Authentication: ${route.auth}. ${route.auth === 'key-or-session' ? 'Use x-api-key with all scope, or a dashboard bearer token. Narrower message/instance scopes are enforced where applicable.' : ''} JSON examples are editable starting points; the server validates the submitted payload.`,
      parameters, security: route.auth === 'key-or-session' ? [{ ApiKeyAuth: [] }, { BearerAuth: [] }] : route.auth === 'session' ? [{ BearerAuth: [] }] : [],
      ...(['POST','PUT','PATCH'].includes(route.method) ? { requestBody: { content } } : {}),
      responses: { '200': { description: 'Successful response' }, '201': { description: 'Created' }, '202': { description: 'Accepted / queued' }, '400': { description: 'Invalid payload or operation' }, '401': { description: 'Missing or invalid authentication' }, '403': { description: 'Permission denied' }, '404': { description: 'Resource not found' }, '429': { description: 'Rate limit exceeded' }, '503': { description: 'Provider or worker unavailable' } },
    };
  }
  return { openapi: '3.1.0', info: { title: 'Gareen Engine API', version: '1.2.0', description: 'Complete registered HTTP catalog. Aliases are included. Provider callbacks use their provider-specific authentication. No request executes from this document.' }, servers: [{ url: origin }], components: { securitySchemes: { ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'x-api-key' }, BearerAuth: { type: 'http', scheme: 'bearer' } } }, paths };
}

export function buildPostman(origin: string) {
  return {
    info: { name: 'Gareen Engine — complete API', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
    variable: [{ key: 'baseUrl', value: origin }, { key: 'apiKey', value: '' }, { key: 'jwt', value: '' }, ...[...new Set(apiCatalog.flatMap(r => [...r.path.matchAll(/:([A-Za-z]\w*)/g)].map(m => m[1])))].map(key => ({ key, value: '' }))],
    item: [...new Set(apiCatalog.map(r => r.group))].map(group => ({ name: group, item: apiCatalog.filter(r => r.group === group).map(route => ({ name: route.id, request: {
      method: route.method, auth: route.auth === 'session' ? { type: 'bearer', bearer: [{ key: 'token', value: '{{jwt}}', type: 'string' }] } : route.auth === 'key-or-session' ? { type: 'apikey', apikey: [{ key: 'key', value: 'x-api-key', type: 'string' }, { key: 'value', value: '{{apiKey}}', type: 'string' }, { key: 'in', value: 'header', type: 'string' }] } : { type: 'noauth' },
      url: '{{baseUrl}}' + route.path.replace(/:([A-Za-z]\w*)/g, '{{$1}}'), description: `Authentication: ${route.auth}. Configure path variables and payload before running.`,
      ...(['POST','PUT','PATCH'].includes(route.method) ? { body: route.multipart ? { mode: 'formdata', formdata: [{ key: 'file', type: 'file', src: [] }] } : { mode: 'raw', raw: JSON.stringify(route.example, null, 2), options: { raw: { language: 'json' } } } } : {}),
    } })) })),
  };
}
