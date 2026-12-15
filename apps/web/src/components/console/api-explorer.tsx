'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { apiCatalog } from '../../lib/api-catalog';
import { apiClient } from '../../lib/api-client';
import { useInstances } from '../../hooks/use-instances';
import { CodeExample } from './code-example';
import { PageHeader } from './page-header';
import styles from './console.module.css';

export async function downloadApiResource(path: string, name: string) {
  const response = await apiClient.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(response.data); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
export function ApiExplorer({ reference = false, groups, title, initialEndpoint, initialInstance }: { reference?: boolean; groups?: string[]; title?: string; initialEndpoint?: string; initialInstance?: string }) {
  const { data: instances = [] } = useInstances();
  const available = useMemo(() => apiCatalog.filter(r => !groups || groups.includes(r.group)), [groups]);
  const [selected, setSelected] = useState(initialEndpoint && available.some(r => r.id === initialEndpoint) ? initialEndpoint : available.find(r=>r.id==='GET /api/v1/instances')?.id || available[0]?.id || '');
  const route = available.find(r => r.id === selected) || available[0];
  const [search, setSearch] = useState(''), [category, setCategory] = useState('');
  const [params, setParams] = useState<Record<string,string>>({}), [body, setBody] = useState('{}'), [query, setQuery] = useState('{}'), [headers,setHeaders]=useState('{}');
  const [auth, setAuth] = useState('session'), [key, setKey] = useState(''), [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{status:number;duration:number;data:any}|null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [origin, setOrigin] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => { setOrigin(new URL(apiClient.defaults.baseURL || '/api/v1', window.location.origin).origin); return () => requestRef.current?.abort(); }, []);
  useEffect(() => { requestRef.current?.abort(); setBusy(false); setResult(null); setError(''); setParams(initialInstance?{id:initialInstance,instanceId:initialInstance,idInstance:initialInstance}:{}); setQuery('{}'); setHeaders('{}'); setBody(JSON.stringify(route?.example || {}, null, 2)); setFile(null); }, [route?.id,initialInstance]);
  useEffect(()=>{if(initialEndpoint&&available.some(r=>r.id===initialEndpoint))setSelected(initialEndpoint)},[initialEndpoint,available]);
  const names = [...new Set([...(route?.path || '').matchAll(/:([A-Za-z]\w*)/g)].map(m => m[1]))];
  const path = (route?.path || '').replace(/:([A-Za-z]\w*)/g, (_, name) => encodeURIComponent(params[name] || ':' + name));
  const examplePath = path.replace(/(\/waInstance[^/]+\/[^/]+\/)[^/]+$/, '$1TOKEN');
  const visible = available.filter(r => (!category || r.group === category) && (r.id + r.group).toLowerCase().includes(search.toLowerCase()));
  const write = route && ['POST','PUT','PATCH'].includes(route.method);
  const run = async (event: React.FormEvent) => {
    event.preventDefault(); if (!route || busy) return; setError('');
    if (names.some(n => !params[n]?.trim())) { setError('Complete all path parameters.'); return; }
    if (auth === 'key' && !key.trim()) { setError('Enter your API key.'); return; }
    if (route.auth === 'session' && auth === 'key') { setError('Account identity and key management require a console session.'); return; }
    if (route.method === 'DELETE' && !window.confirm('Delete this resource? ' + route.path)) return;
    let payload: any, queryParams: any, requestHeaders: any;
    try { requestHeaders=JSON.parse(headers);if(!requestHeaders||Array.isArray(requestHeaders)||typeof requestHeaders!=='object'||Object.values(requestHeaders).some(v=>typeof v!=='string'))throw new Error('Headers must be a JSON object of string values.');payload = write ? JSON.parse(body) : undefined; queryParams = JSON.parse(query); if (!queryParams || Array.isArray(queryParams) || typeof queryParams !== 'object') throw new Error('Query parameters must be a JSON object.'); }
    catch (e: any) { setError(e.message); return; }
    if (route.multipart) { if (!file) { setError('Choose a file to upload.'); return; } const form = new FormData(); for (const [k,v] of Object.entries(payload || {})) form.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v)); form.append('file', file); payload = form; }
    const controller = new AbortController(); requestRef.current = controller; setBusy(true); setResult(null); const start = performance.now();
    try {
      const client = auth === 'key' ? axios.create({ headers: { 'x-api-key': key.trim() } }) : apiClient;
      const response = await client.request({ url: origin + path, method: route.method, params: queryParams, data: payload, headers: route.multipart ? { ...requestHeaders, 'Content-Type': undefined } : { ...requestHeaders, 'Content-Type': 'application/json' }, timeout: 65000, signal: controller.signal, validateStatus: () => true });
      if (!controller.signal.aborted) setResult({ status: response.status, duration: Math.round(performance.now() - start), data: response.data });
    } catch (e: any) { if (!controller.signal.aborted) setError(e.message || 'Request failed.'); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  };
  if (!route) return <p>No endpoints in this category.</p>;
  return <div className={styles.page}>
    <PageHeader title={title || (reference ? 'API reference' : 'API playground')} description={`${available.length} registered HTTP operations. Search, configure parameters and inspect real responses.`}>
      <button className={styles.secondary} onClick={() => downloadApiResource('/developer/openapi.json', 'gareen-openapi.json').catch(e=>setError(e.message))}>OpenAPI</button>
      <button className={styles.secondary} onClick={() => downloadApiResource('/developer/postman-collection.json', 'gareen-postman.json').catch(e=>setError(e.message))}>Postman</button>
    </PageHeader>
    {error && <div className={styles.notice} role="alert">{error}</div>}
    <div className={styles.fields} style={{marginBottom:20}}><label className={styles.field}>Search endpoints<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search route, action or category" /></label><label className={styles.field}>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{[...new Set(available.map(r=>r.group))].map(g=><option key={g}>{g}</option>)}</select></label></div>
    <label className={styles.field} style={{marginBottom:24}}>Endpoint ({visible.length})<select value={selected} onChange={e=>setSelected(e.target.value)}>{!visible.some(r=>r.id===selected)&&<option value={selected}>{selected}</option>}{visible.map(r=><option key={r.id} value={r.id}>{r.id}</option>)}</select></label>
    <div className={styles.split}><form className={styles.stack} onSubmit={run}>
      <p className={styles.help}>Authentication: <strong>{route.auth}</strong>. Full-access keys use <code>all</code>; narrower message/instance scopes remain enforced. Provider callbacks require their provider credentials.</p>
      {names.length > 0 && <div className={styles.fields}>{names.map(name=><label key={name} className={styles.field}>{name}<input required type={/token|secret/i.test(name)?'password':'text'} value={params[name] || ''} onChange={e=>setParams({...params,[name]:e.target.value})}/>{(name==='instanceId'||name==='idInstance'||name==='id'&&route.path.includes('/instances/:id'))&&<select aria-label="Use connected instance" value={params[name] || ''} onChange={e=>setParams({...params,[name]:e.target.value})}><option value="">Choose instance</option>{instances.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select>}</label>)}</div>}
      <label className={styles.field}>Query parameters (JSON)<textarea rows={3} value={query} onChange={e=>setQuery(e.target.value)} placeholder={'{"limit": 50}'}/></label>
      <label className={styles.field}>Additional headers (JSON)<textarea rows={3} autoComplete="off" value={headers} onChange={e=>setHeaders(e.target.value)}/><small>Use for provider verification and integration tokens. Values stay in this page only.</small></label>
      {write && <label className={styles.field}>{route.multipart?'Upload fields':'Request body'} (JSON)<textarea rows={10} value={body} onChange={e=>setBody(e.target.value)}/><small>Editable starting example. Required business fields are validated by the server.</small></label>}
      {write&&<details className={styles.codePanel}><summary style={{padding:12,cursor:'pointer'}}>Request schema</summary><pre>{JSON.stringify(route.schema,null,2)}</pre></details>}
      {route.multipart&&<label className={styles.field}>File<input key={route.id} type="file" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>}
      {!reference&&<><label className={styles.field}>Authentication<select value={auth} onChange={e=>{setAuth(e.target.value);setKey('')}}><option value="session">Current console session</option><option value="key">API key</option></select></label>{auth==='key'&&<label className={styles.field}>API key<input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)}/></label>}<button className={styles.primary} disabled={busy || !origin}>{busy?'Running…':route.method==='GET'?'Run request':'Execute '+route.method}</button>{route.method!=='GET'&&<p className={styles.help}>This executes a real operation and may send messages or change stored data.</p>}</>}
      {reference&&<Link className={styles.primary} href={'/playground?endpoint='+encodeURIComponent(route.id)}>Try this endpoint</Link>}
    </form><div className={styles.stack}><div className={styles.codePanel}><div className={styles.codeToolbar}>{route.method} {route.path}</div><pre>Success: 200 / 201 / 202{'\n'}Errors: 400 validation · 401 authentication · 403 permission · 404 resource · 429 rate limit · 503 worker/provider</pre></div>
      {route.multipart?<div className={styles.codePanel}><pre>{`curl --request ${route.method} '${origin}${examplePath}' --header "x-api-key: $GAREEN_API_KEY" --form 'file=@/path/to/file'`}</pre></div>:<CodeExample authentication={route.auth==='session'?'session':route.auth==='key-or-session'?'key':'none'} url={origin+examplePath+(()=>{try{const values=JSON.parse(query);const qs=new URLSearchParams(Object.entries(values).map(([k,v])=>[k,String(v)]));return qs.size?'?'+qs:''}catch{return ''}})()} verb={route.method} body={write?(()=>{try{return JSON.parse(body)}catch{return {}}})():undefined}/>}
      {result&&<section aria-label="Response" className={styles.codePanel}><div className={styles.codeToolbar}>{result.status} · {result.duration} ms</div><pre>{typeof result.data==='string'?result.data:JSON.stringify(result.data,null,2)}</pre></section>}
    </div></div>
  </div>;
}
