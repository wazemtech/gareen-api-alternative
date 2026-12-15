const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
require('tsx/cjs');
const shared = require('../packages/shared/src/schemas.ts');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const walk = (n, fn) => { fn(n); ts.forEachChild(n, c => walk(c, fn)); };
function jsonSchema(z) {
  const d=z?._def;if(!d)return {};
  if(d.typeName==='ZodEffects')return jsonSchema(d.schema);
  if(d.typeName==='ZodOptional')return jsonSchema(d.innerType);
  if(d.typeName==='ZodDefault')return {...jsonSchema(d.innerType),default:d.defaultValue()};
  if(d.typeName==='ZodNullable')return {anyOf:[jsonSchema(d.innerType),{type:'null'}]};
  if(d.typeName==='ZodObject'){const shape=d.shape();return {type:'object',properties:Object.fromEntries(Object.entries(shape).map(([k,v])=>[k,jsonSchema(v)])),required:Object.entries(shape).filter(([,v])=>!v.isOptional()).map(([k])=>k),additionalProperties:d.unknownKeys==='passthrough'};}
  if(d.typeName==='ZodArray')return {type:'array',items:jsonSchema(d.type),...(d.minLength?{minItems:d.minLength.value}:{}),...(d.maxLength?{maxItems:d.maxLength.value}:{})};
  if(d.typeName==='ZodEnum')return {type:'string',enum:d.values};
  if(d.typeName==='ZodLiteral')return {const:d.value};
  if(d.typeName==='ZodUnion'||d.typeName==='ZodDiscriminatedUnion')return {anyOf:[...d.options].map(jsonSchema)};
  if(d.typeName==='ZodRecord')return {type:'object',additionalProperties:jsonSchema(d.valueType)};
  const type={ZodString:'string',ZodNumber:'number',ZodBoolean:'boolean',ZodDate:'string'}[d.typeName];if(!type)return {};
  const result={type};for(const check of d.checks||[]){if(check.kind==='int')result.type='integer';if(check.kind==='min')result[type==='string'?'minLength':'minimum']=check.value;if(check.kind==='max')result[type==='string'?'maxLength':'maximum']=check.value;if(['email','url','uuid','datetime'].includes(check.kind))result.format={url:'uri',datetime:'date-time'}[check.kind]||check.kind;}
  return result;
}
function generate() {
  const app = ts.createSourceFile('app.ts', read('apps/gateway/src/app.ts'), 99, true);
  const imports = {}, mounts = [], definitions = [];
  walk(app, n => {
    if (ts.isImportDeclaration(n) && n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings)) {
      for (const e of n.importClause.namedBindings.elements) imports[e.name.text] = n.moduleSpecifier.text.replace('./', '').replace(/\.js$/, '.ts');
    }
    if (ts.isCallExpression(n) && n.expression.getText(app) === 'app.register') {
      const file = imports[n.arguments[0]?.getText(app)];
      if (!file?.startsWith('routes/')) return;
      const options = n.arguments[1];
      const prefix = options && ts.isObjectLiteralExpression(options) ? options.properties.find(p => p.name?.getText(app) === 'prefix')?.initializer?.text || '' : '';
      mounts.push({ file, prefix });
    }
  });
  const samples = { to: '923001234567', chatId: '923001234567@s.whatsapp.net', groupId: 'GROUP_ID@g.us', idMessage: 'MESSAGE_ID', messageId: 'MESSAGE_ID', message: 'Hello', text: 'Hello', content: 'Hello', name: 'Example', groupName: 'New group', chatIds: ['923001234567@s.whatsapp.net'], participantChatIds: ['923001234567@s.whatsapp.net'], reaction: '👍', latitude: 24.86, longitude: 67.01, options: ['Yes', 'No'], type: 'TEXT', mediaUrl: 'https://example.com/file.png', contact: { phoneContact: '923001234567', firstName: 'Contact' }, priority: 1, recipients: ['923001234567'], instanceId: 'INSTANCE_ID', catalogId: 'CATALOG_ID', secret: '', signature: '', payload: {} };
  for (const file of fs.readdirSync(path.join(root, 'apps/gateway/src/routes')).filter(f => f.endsWith('.routes.ts'))) {
    const source = read('apps/gateway/src/routes/' + file), sf = ts.createSourceFile(file, source, 99, true);
    walk(sf, n => {
      if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || n.expression.expression.getText(sf) !== 'fastify' || !['get','post','put','patch','delete'].includes(n.expression.name.text) || !ts.isStringLiteral(n.arguments[0])) return;
      let handler = n.arguments[n.arguments.length - 1];
      if (ts.isIdentifier(handler)) {
        walk(sf, d => { if (ts.isVariableDeclaration(d) && d.name.getText(sf) === handler.getText(sf) && d.initializer) handler = d.initializer; });
      }
      const code = handler.getText(sf);
      const fields = [...new Set([...code.matchAll(/\b(?:body|b|input)\??\.([A-Za-z]\w*)/g)].map(m => m[1]))];
      let example = Object.fromEntries(fields.map(k => [k, samples[k] ?? (/^(is|has|all|enabled|archive|pin|mute)/i.test(k) ? false : '')]));
      const schemaName=code.match(/\b(\w+)\.(?:safeParse|parse)\((?:request|req)\.body\)/)?.[1];
      const schema=schemaName&&shared[schemaName]?jsonSchema(shared[schemaName]):{type:'object',additionalProperties:true};
      const makeExample=(s,key)=>{if(s.default!==undefined)return s.default;if(s.enum)return s.enum[0];if(samples[key]!==undefined)return samples[key];if(s.const!==undefined)return s.const;if(s.anyOf)return makeExample(s.anyOf[0],key);if(s.type==='array')return Array.from({length:s.minItems||1},()=>makeExample(s.items,''));if(s.type==='object')return Object.fromEntries((s.required||[]).map(k=>[k,makeExample(s.properties[k],k)]));if(s.type==='number'||s.type==='integer')return s.minimum||1;if(s.type==='boolean')return false;return ''};
      if(schema.properties){example=makeExample(schema,'');if(schema.properties.to)example.to=samples.to;}
      const group = file.replace('.routes.ts', '');
      if(group==='mcp')example={jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'Gareen playground',version:'1.0.0'}}};
      const auth = group === 'auth' ? (n.arguments[0].text === '/me' ? 'session' : 'none') : group === 'api-keys' ? 'session' : group === 'green-api-compat' ? 'path-token' : /public\/branding|\/webhook\/|\/hooks\/|\/telegram\//.test(n.arguments[0].text) ? 'provider' : 'key-or-session';
      definitions.push({ file: 'routes/' + file, path: n.arguments[0].text, method: n.expression.name.text.toUpperCase(), group, auth, example, schema, multipart: /request\.file\(|req\.file\(/.test(code), source: file, line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1 });
    });
  }
  const routes = mounts.flatMap(m => definitions.filter(d => d.file === m.file).map(d => ({ ...d, path: (m.prefix + d.path).replace(/\/$/, '') || '/' })));
  routes.push({ path: '/health', method: 'GET', group: 'health', auth: 'none', example: {}, schema: {}, multipart: false, source: 'app.ts', line: app.getLineAndCharacterOfPosition(app.text.indexOf("app.get('/health'")).line + 1 });
  const unique = [...new Map(routes.map(r => [r.method + ' ' + r.path, r])).values()].map(({file, ...r}) => ({ ...r, id: r.method + ' ' + r.path }));
  const output = '// Generated by scripts/generate-api-catalog.cjs. Do not edit by hand.\nexport interface ApiRoute { id:string; path:string; method:string; group:string; auth:string; example:Record<string,unknown>; schema:Record<string,any>; multipart:boolean; source:string; line:number }\nexport const apiCatalog: ApiRoute[] = ' + JSON.stringify(unique, null, 2) + ';\n';
  for (const target of ['apps/gateway/src/generated/api-catalog.ts', 'apps/web/src/lib/api-catalog.ts']) {
    const full = path.join(root, target); fs.mkdirSync(path.dirname(full), {recursive:true});
    if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== output) fs.writeFileSync(full, output);
  }
  fs.mkdirSync(path.join(root,'docs'),{recursive:true});
  fs.writeFileSync(path.join(root,'docs/api-endpoints-inventory.csv'),'Method,Path,Module,Source line\n'+unique.map(r=>[r.method,r.path,r.source,r.line].join(',')).join('\n')+'\n');
  return unique;
}
if (require.main === module) console.log(`Generated ${generate().length} API catalog entries.`);
module.exports = { generate };
