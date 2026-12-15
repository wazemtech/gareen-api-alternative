'use client';
import { useEffect, useState } from 'react';
import { ApiExplorer, downloadApiResource } from '../../components/console/api-explorer';
import { apiClient } from '../../lib/api-client';
import styles from '../../components/console/console.module.css';
const groups=['developer','mcp'];
export default function Page(){const[packages,setPackages]=useState<any[]>([]),[error,setError]=useState('');useEffect(()=>{apiClient.get('/developer/integration-packages').then(r=>setPackages(Array.isArray(r.data.data)?r.data.data:Object.values(r.data.data||{}))).catch(e=>setError(e.message))},[]);
  const download=(path:string,name:string)=>downloadApiResource(path,name).catch(e=>setError(e.response?.data?.error?.message||e.message));
  return <div className={styles.stack}>{error&&<p role="alert" className={styles.notice}>{error}</p>}<section className={styles.section}><h2>Client libraries & integration packages</h2><div className={styles.actions}>{['node','python','php','laravel'].map(language=><button key={language} className={styles.secondary} onClick={()=>download(`/developer/sdk/${language}`,`gareen-${language}.${language==='python'?'py':language==='php'||language==='laravel'?'php':'ts'}`)}>{language} SDK</button>)}{packages.map((p:any)=><button key={p.id||p.packageId||p.name} className={styles.secondary} disabled={p.available===false} onClick={()=>download(`/developer/integration-packages/${p.id||p.packageId}/download`,p.file||p.fileName||'integration.zip')}>{p.name}{p.available===false?' (not packaged)':''}</button>)}</div><p className={styles.help} style={{marginTop:12}}>MCP endpoint: POST /api/v1/mcp · authenticate with an all-scope API key. Use the request editor below to initialize, list tools or call a tool.</p></section><ApiExplorer groups={groups} title="Developer tools"/></div>;
}
