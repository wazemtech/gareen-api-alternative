'use client';

import React, { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';

const unwrap = (response: any) => response.data?.data ?? response.data;
const fmtRate = (value: number) => `${Number(value || 0).toFixed(1)}%`;

function Kpi({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return <Card><CardContent className="p-4"><div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div><div className="mt-1 text-2xl font-bold text-foreground">{value}</div>{detail && <div className="mt-1 text-xs text-muted-foreground">{detail}</div>}</CardContent></Card>;
}

function Bars({ title, rows, metric = 'total' }: { title: string; rows: any[]; metric?: string }) {
  const max = Math.max(1, ...rows.map((row) => Number(row[metric] || 0)));
  return <Card><CardContent className="p-5"><h3 className="mb-4 font-semibold text-foreground">{title}</h3><div className="space-y-3">{rows.slice(0, 14).map((row) => <div key={row.name || row.label}><div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>{row.name || row.label}</span><span>{row[metric] || 0} · Read {fmtRate(row.readRate)}</span></div><div className="h-2 overflow-hidden rounded bg-muted"><div className="h-full rounded bg-primary" style={{ width: `${Math.max(2, (Number(row[metric] || 0) / max) * 100)}%` }} /></div></div>)}</div></CardContent></Card>;
}

export function CampaignAnalytics() {
  const [data, setData] = useState<any>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = async () => {
    setBusy(true);
    try {
      const [analytics, performance] = await Promise.all([apiClient.get('/crm/analytics/campaigns'), apiClient.get('/crm/analytics/agents')]);
      setData(unwrap(analytics)); setAgents(unwrap(performance));
    } catch (error: any) { setMessage(error.response?.data?.error?.message || 'Analytics load nahi ho sakin.'); }
    finally { setBusy(false); }
  };
  useEffect(() => { load(); }, []);

  const download = async (campaign: any) => {
    const response = await apiClient.get(`/crm/analytics/campaigns/${campaign.id}/export.csv`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data); const link = document.createElement('a');
    link.href = url; link.download = `${campaign.name.replace(/[^a-z0-9]+/gi, '-')}-analytics.csv`; link.click(); URL.revokeObjectURL(url);
  };

  if (!data) return <div className="rounded-xl border border-border p-10 text-center text-muted-foreground">{busy ? 'Campaign analytics load ho rahi hain…' : message || 'Analytics available nahi.'}</div>;
  const o = data.overall;
  return <div className="space-y-5">
    <div className="flex items-center justify-between"><div><h2 className="text-xl font-semibold text-foreground">Campaign performance</h2><p className="text-sm text-muted-foreground">Live delivery funnel, replies, failures aur audience breakdown.</p></div><Button variant="outline" onClick={load} disabled={busy}><RefreshCw className={`mr-2 h-4 w-4 ${busy ? 'animate-spin' : ''}`} />Refresh</Button></div>
    {message && <div className="rounded border border-primary bg-primary/5 p-3 text-sm text-foreground">{message}</div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6"><Kpi label="Campaigns" value={o.campaigns}/><Kpi label="Recipients" value={o.total}/><Kpi label="Delivery rate" value={fmtRate(o.deliveryRate)} detail={`${o.delivered} delivered`}/><Kpi label="Read rate" value={fmtRate(o.readRate)} detail={`${o.read} read`}/><Kpi label="Reply rate" value={fmtRate(o.replyRate)} detail={`${o.replied} replies`}/><Kpi label="Avg response" value={`${o.averageResponseMinutes || 0}m`} detail={`${o.failed} failed`}/></div>
    <Card><CardContent className="overflow-x-auto p-0"><div className="border-b border-border p-4 font-semibold text-foreground">Campaign comparison</div><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-background text-xs text-muted-foreground"><tr>{['Campaign','Instance','Total','Delivered','Read','Replies','Failed','Response','Export'].map((h)=><th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody>{data.campaigns.map((c:any)=><tr key={c.id} className="border-t border-border text-foreground"><td className="px-4 py-3"><div className="font-medium text-foreground">{c.name}</div><div className="text-xs text-muted-foreground">{c.status}</div></td><td className="px-4 py-3">{c.instanceName}</td><td className="px-4 py-3">{c.total}</td><td className="px-4 py-3">{fmtRate(c.deliveryRate)}</td><td className="px-4 py-3">{fmtRate(c.readRate)}</td><td className="px-4 py-3">{fmtRate(c.replyRate)}</td><td className="px-4 py-3 text-foreground">{c.failed}</td><td className="px-4 py-3">{c.averageResponseMinutes}m</td><td className="px-4 py-3"><button onClick={()=>download(c)} className="rounded p-2 hover:bg-muted" title="Download CSV"><Download className="h-4 w-4"/></button></td></tr>)}</tbody></table></CardContent></Card>
    <div className="grid gap-4 lg:grid-cols-2"><Bars title="Performance by contact group" rows={data.byGroup}/><Bars title="Performance by instance" rows={data.byInstance}/><Bars title="Messages by hour" rows={data.byHour}/><Bars title="Messages by day" rows={data.byDay}/></div>
    <div className="grid gap-4 lg:grid-cols-2"><Card><CardContent className="p-5"><h3 className="mb-4 font-semibold text-foreground">Failed-number breakdown</h3><div className="max-h-80 space-y-2 overflow-auto">{data.failedNumbers.length ? data.failedNumbers.map((row:any,index:number)=><div key={`${row.phone}-${index}`} className="rounded-lg bg-background p-3 text-sm"><div className="flex justify-between"><span className="text-foreground">{row.name || row.phone}</span><span className="text-foreground">{row.attempts} attempts</span></div><div className="text-xs text-muted-foreground">{row.phone} · {row.campaignName}</div><div className="mt-1 text-xs text-foreground">{row.error}</div></div>):<div className="text-sm text-muted-foreground">No failed numbers.</div>}</div></CardContent></Card>
    <Card><CardContent className="p-5"><h3 className="mb-4 font-semibold text-foreground">Agent performance</h3><div className="space-y-2">{agents.map((agent:any)=><div key={agent.member.id} className="grid grid-cols-[1fr_repeat(5,auto)] gap-4 rounded-lg bg-background p-3 text-sm"><span className="text-foreground">{agent.member.name}</span><span className="text-muted-foreground">{agent.assigned} assigned</span><span className="text-foreground">{agent.open} open</span><span className="text-foreground">{agent.resolved} resolved</span><span className="text-foreground">{agent.handledChats} chats</span><span className="text-foreground">{agent.averageResponseMinutes}m response</span></div>)}</div></CardContent></Card></div>
  </div>;
}
