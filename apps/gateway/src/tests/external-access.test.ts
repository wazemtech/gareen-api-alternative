import assert from 'node:assert/strict';
import { test } from 'node:test';
import crypto from 'node:crypto';
import Fastify from 'fastify';
import authPlugin from '../plugins/auth.js';
import { crmRoutes } from '../routes/crm.routes.js';
import { flowsRoutes } from '../routes/flows.routes.js';
import { integrationsRoutes } from '../routes/integrations.routes.js';
import { campaignAnalyticsRoutes } from '../routes/campaign-analytics.routes.js';
import { chatLabelsRoutes } from '../routes/chat-labels.routes.js';
import { developerRoutes } from '../routes/developer.routes.js';
import { SendMediaMessageSchema } from '@gareen/shared';
import { apiCatalog } from '../generated/api-catalog.js';
import { buildOpenApi, buildPostman } from '../services/api-catalog.js';

async function fixture() {
  const app=Fastify(); const calls:any[]=[];let revoked=false; const conversations=new Map<string,any>();
  const key={id:'key',userId:'owner',scopes:['all'],isActive:true,expiresAt:null};
  const conversation={findMany:async({where}:any)=>[...conversations.values()].filter(r=>r.instanceId===where.instanceId&&r.userId===where.userId),findUnique:async({where}:any)=>conversations.get(where.instanceId_chatJid.chatJid),upsert:async({where,create,update}:any)=>{const id=where.instanceId_chatJid.chatJid;const row=conversations.has(id)?{...conversations.get(id),...update}:create;conversations.set(id,row);return row}};
  const list=async(args:any)=>{calls.push(args);return []};
  const prisma:any={
    apiKey:{findUnique:async({where}:any)=>where.keyHash===crypto.createHash('sha256').update('test-key').digest('hex')?{...key,isActive:!revoked}:null,updateMany:async()=>({count:revoked?0:1})},
    contact:{findMany:list},botFlow:{findMany:list,findFirst:async({where}:any)=>where.userId==='owner'&&where.id==='owned'?{id:'owned',userId:'owner'}:null},integration:{findMany:list},campaign:{findMany:list},conversation,
    instance:{findFirst:async({where}:any)=>where.id==='owned'&&where.userId==='owner'?{id:'owned',userId:'owner'}:null},
  };prisma.$transaction=async(fn:any)=>fn(prisma);
  app.decorate('prisma',prisma);app.decorate('redis',{} as any);app.decorate('queues',{} as any);
  await app.register(authPlugin);await app.register(crmRoutes,{prefix:'/api/v1/crm'});await app.register(flowsRoutes,{prefix:'/api/v1/crm'});await app.register(integrationsRoutes,{prefix:'/api/v1/crm'});await app.register(campaignAnalyticsRoutes,{prefix:'/api/v1/crm'});await app.register(chatLabelsRoutes,{prefix:'/api/v1/instances'});await app.ready();
  return {app,key,calls,revoke:()=>{revoked=true}};
}
test('full API key reaches CRM, flows, integrations and campaign analytics with owner-scoped queries',async()=>{
  const {app,calls}=await fixture();try{for(const path of ['contacts','flows','integrations','analytics/campaigns']){const r=await app.inject({method:'GET',url:'/api/v1/crm/'+path,headers:{'x-api-key':'test-key'}});assert.equal(r.statusCode,200,r.body)}assert.equal(calls.length,4);assert.ok(calls.every(c=>c.where.userId==='owner'));}finally{await app.close()}
});
test('anonymous, invalid, revoked and narrowly scoped keys cannot access newly exposed management routes',async()=>{
  const {app,key,revoke}=await fixture();try{const url='/api/v1/crm/contacts';assert.equal((await app.inject({method:'GET',url})).statusCode,401);assert.equal((await app.inject({method:'GET',url,headers:{'x-api-key':'bad'}})).statusCode,401);key.scopes=['messages:read'];assert.equal((await app.inject({method:'GET',url,headers:{'x-api-key':'test-key'}})).statusCode,403);key.scopes=['all'];revoke();assert.equal((await app.inject({method:'GET',url,headers:{'x-api-key':'test-key'}})).statusCode,403)}finally{await app.close()}
});
test('API key cannot read another account flow or write another account chat labels',async()=>{
  const {app}=await fixture();try{assert.equal((await app.inject({method:'GET',url:'/api/v1/crm/flows/foreign',headers:{'x-api-key':'test-key'}})).statusCode,404);assert.equal((await app.inject({method:'PUT',url:'/api/v1/instances/foreign/chat-labels',headers:{'x-api-key':'test-key'},payload:{chatId:'923001234567@s.whatsapp.net',favourite:true,lists:['Friends']}})).statusCode,404)}finally{await app.close()}
});
test('favourites and custom lists round-trip through persistent conversation storage',async()=>{
  const {app}=await fixture();try{const payload={chatId:'923001234567@s.whatsapp.net',favourite:true,lists:['Friends','Friends']};const r=await app.inject({method:'PUT',url:'/api/v1/instances/owned/chat-labels',headers:{'x-api-key':'test-key'},payload});assert.equal(r.statusCode,200,r.body);const loaded=await app.inject({method:'GET',url:'/api/v1/instances/owned/chat-labels',headers:{'x-api-key':'test-key'}});assert.deepEqual(loaded.json().data,[{...payload,lists:['Friends']}]);}finally{await app.close()}
});
test('OpenAPI and Postman include every registered catalog operation, with explicit parameter and authentication metadata',()=>{
  const spec=buildOpenApi('http://localhost:3001'),postman=buildPostman('http://localhost:3001');
  assert.equal(Object.values(spec.paths).reduce((n,p)=>n+Object.keys(p).length,0),apiCatalog.length);
  assert.equal(postman.item.reduce((n,g)=>n+g.item.length,0),apiCatalog.length);
  const ids=Object.values(spec.paths).flatMap(p=>Object.values(p).map((o:any)=>o.operationId));assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(spec.paths['/api/v1/crm/flows'].get.security,[{ApiKeyAuth:[]},{BearerAuth:[]}]);
  assert.deepEqual(spec.paths['/api/v1/api-keys'].post.security,[{BearerAuth:[]}]);
  for(const [path,operations]of Object.entries(spec.paths))for(const op of Object.values(operations)as any[]){for(const parameter of op.parameters)assert.ok(path.includes('{'+parameter.name+'}'))}
  const media=apiCatalog.find(r=>r.id==='POST /api/v1/instances/:id/messages/media')!;assert.ok(SendMediaMessageSchema.safeParse(media.example).success);
});

test('developer downloads include the correct gateway port and valid text-message SDK payloads',async()=>{
  const app=Fastify();app.decorate('authenticateAny',async()=>{});await app.register(developerRoutes,{prefix:'/api/v1/developer'});
  try {
    const spec=await app.inject({method:'GET',url:'/api/v1/developer/openapi.json',headers:{host:'gateway.example:8080'}});assert.equal(spec.json().servers[0].url,'http://gateway.example:8080');
    for(const language of ['node','python','php','laravel']){const response=await app.inject({method:'GET',url:'/api/v1/developer/sdk/'+language});assert.equal(response.statusCode,200);assert.ok(response.headers['content-disposition']);assert.match(response.body,/text/);assert.doesNotMatch(response.body,/JSON.stringify\(\{ to, content \}\)|json=\{'to': to, 'content': content\}|compact\('to', 'content'\)/);}
    const packages=await app.inject({method:'GET',url:'/api/v1/developer/integration-packages'});assert.ok(packages.json().data.length>=4);assert.ok(packages.json().data.every((p:any)=>p.available));
    const archive=await app.inject({method:'GET',url:'/api/v1/developer/integration-packages/n8n/download'});assert.equal(archive.statusCode,200);assert.ok(archive.rawPayload.length>100);
  }finally{await app.close()}
});
