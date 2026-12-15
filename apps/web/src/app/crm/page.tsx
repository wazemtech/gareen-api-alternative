'use client';

import React, { useEffect, useMemo, useState } from 'react';
import readXlsxFile from 'read-excel-file';
import { apiClient } from '../../lib/api-client';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { BarChart3, Bot, ContactRound, LayoutTemplate, Megaphone, MessageSquare, PlugZap, RefreshCw, Send, Upload, Users } from 'lucide-react';
import { CampaignAnalytics } from '../../components/crm/campaign-analytics';
import { IntegrationHub } from '../../components/crm/integration-hub';

type Tab = 'campaigns' | 'analytics' | 'contacts' | 'templates' | 'automation' | 'inbox' | 'team' | 'integrations';
const tabs: Array<{ id: Tab; label: string; icon: React.ElementType }> = [
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'contacts', label: 'Contacts', icon: ContactRound },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'automation', label: 'AI & Automation', icon: Bot },
  { id: 'inbox', label: 'Team Inbox', icon: MessageSquare },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'integrations', label: 'Integrations', icon: PlugZap },
];

const inputClass = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary';
const labelClass = 'space-y-1 text-xs font-medium text-muted-foreground';
const unwrap = (response: any) => response.data?.data ?? response.data ?? [];
const splitList = (value: string) => value.split(/[\n,]+/).map((v) => v.trim()).filter(Boolean);
const parseCsv = (text: string): Record<string, string>[] => {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const parseLine = (line: string) => { const values: string[] = []; let value = ''; let quoted = false; for (let i = 0; i < line.length; i++) { const char = line[i]; if (char === '"' && line[i + 1] === '"') { value += '"'; i++; } else if (char === '"') quoted = !quoted; else if (char === ',' && !quoted) { values.push(value.trim()); value = ''; } else value += char; } values.push(value.trim()); return values; };
  const headers = parseLine(lines.shift() || '').map((header) => header.toLowerCase());
  return lines.map((line) => Object.fromEntries(parseLine(line).map((value, index) => [headers[index] || `field_${index + 1}`, value])));
};

export default function CrmPage() {
  const [tab, setTab] = useState<Tab>('campaigns');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [instances, setInstances] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [automations, setAutomations] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [knowledgeBases, setKnowledgeBases] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [team, setTeam] = useState<any[]>([]);
  const [performance, setPerformance] = useState<any[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);

  const [contactForm, setContactForm] = useState({ name: '', phone: '', email: '', company: '', tags: '', notes: '', instanceId: '' });
  const [groupName, setGroupName] = useState('');
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [templateForm, setTemplateForm] = useState({ name: '', category: 'General', type: 'TEXT', language: 'en', content: '', mediaUrl: '', isQuickReply: false });
  const [previewValues, setPreviewValues] = useState('name=Ali\ncompany=Acme');
  const [campaignForm, setCampaignForm] = useState({ name: '', instanceId: '', templateId: '', type: 'TEXT', content: '', mediaUrl: '', options: '', recipients: '', groupIds: [] as string[], speedPerMinute: '15', scheduledAt: '' });
  const [providerForm, setProviderForm] = useState({ name: 'OpenAI', model: 'gpt-4o-mini', baseUrl: 'https://api.openai.com/v1', apiKey: '' });
  const [kbForm, setKbForm] = useState({ name: '', title: '', content: '' });
  const [automationForm, setAutomationForm] = useState({ name: '', instanceId: '', type: 'KEYWORD', keywords: '', responseText: '', aiProviderId: '', knowledgeBaseId: '', webhookUrl: '', start: '09:00', end: '18:00', handoffOnMatch: false });
  const [teamForm, setTeamForm] = useState({ name: '', email: '', password: '', role: 'AGENT' });
  const [reply, setReply] = useState('');
  const [note, setNote] = useState('');
  const [presence, setPresence] = useState<any[]>([]);

  const flash = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 4000); };

  const loadAll = async () => {
    setBusy(true);
    try {
      const results = await Promise.all([
        apiClient.get('/instances'), apiClient.get('/crm/contacts'), apiClient.get('/crm/groups'),
        apiClient.get('/crm/templates'), apiClient.get('/crm/campaigns'), apiClient.get('/crm/automations'),
        apiClient.get('/crm/ai-providers'), apiClient.get('/crm/knowledge-bases'), apiClient.get('/crm/conversations'),
        apiClient.get('/crm/team'), apiClient.get('/crm/team/performance'),
      ]);
      setInstances(unwrap(results[0])); setContacts(unwrap(results[1])); setGroups(unwrap(results[2]));
      setTemplates(unwrap(results[3])); setCampaigns(unwrap(results[4])); setAutomations(unwrap(results[5]));
      setProviders(unwrap(results[6])); setKnowledgeBases(unwrap(results[7])); setConversations(unwrap(results[8]));
      setTeam(unwrap(results[9])); setPerformance(unwrap(results[10]));
    } catch (error: any) { flash(error.response?.data?.error?.message || 'CRM data load nahi ho saka.'); }
    finally { setBusy(false); }
  };

  useEffect(() => { loadAll(); }, []);
  useEffect(() => {
    if (!campaignForm.instanceId && instances[0]) setCampaignForm((v) => ({ ...v, instanceId: instances[0].id }));
    if (!automationForm.instanceId && instances[0]) setAutomationForm((v) => ({ ...v, instanceId: instances[0].id }));
  }, [instances]);
  useEffect(() => {
    if (!selectedConversation) return;
    const readPresence = () => apiClient.get(`/crm/conversations/${selectedConversation.id}/presence`).then((r) => setPresence(unwrap(r))).catch(() => undefined);
    readPresence();
    const timer = window.setInterval(readPresence, 4000);
    return () => window.clearInterval(timer);
  }, [selectedConversation?.id]);

  const act = async (work: () => Promise<any>, message: string) => {
    setBusy(true);
    try { await work(); flash(message); await loadAll(); } catch (error: any) { flash(error.response?.data?.error?.message || error.message || 'Action failed'); setBusy(false); }
  };

  const importContacts = async (file: File) => {
    let rows: Record<string, unknown>[];
    if (file.name.toLowerCase().endsWith('.csv')) rows = parseCsv(await file.text());
    else {
      const sheet = await readXlsxFile(file);
      const headers = (sheet.shift() || []).map((value) => String(value || '').toLowerCase());
      rows = sheet.map((row) => Object.fromEntries(row.map((value, index) => [headers[index] || `field_${index + 1}`, value ?? ''])));
    }
    await act(() => apiClient.post('/crm/contacts/import', { rows, instanceId: contactForm.instanceId || null }), `${rows.length} rows import process ho gayin.`);
  };

  const previewMap = useMemo(() => Object.fromEntries(splitList(previewValues).map((pair) => { const [key, ...rest] = pair.split('='); return [key, rest.join('=')]; })), [previewValues]);
  const renderedPreview = templateForm.content.replace(/{{\s*([\w.-]+)\s*}}/g, (_m, key) => previewMap[key] || `{{${key}}}`);

  const openConversation = async (conversation: any) => {
    setSelectedConversation(conversation);
    const response = await apiClient.get(`/crm/conversations/${conversation.id}/messages`);
    setMessages(unwrap(response));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
        <div><h1 className="text-3xl font-bold text-foreground">CRM</h1><p className="mt-1 text-sm text-muted-foreground">Manage contacts, campaigns, reusable messages and your team inbox.</p></div>
        <Button variant="outline" onClick={loadAll} disabled={busy}><RefreshCw className={`mr-2 h-4 w-4 ${busy ? 'animate-spin' : ''}`} />Refresh</Button>
      </div>
      {notice && <div className="rounded-lg border border-primary/50 bg-primary/5 px-4 py-3 text-sm text-foreground">{notice}</div>}
      <div className="console-tabs">{tabs.map((item) => <button key={item.id} aria-pressed={tab === item.id} onClick={() => setTab(item.id)} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm ${tab === item.id ? 'bg-primary text-foreground' : 'bg-background text-foreground hover:bg-muted'}`}><item.icon className="h-4 w-4" />{item.label}</button>)}</div>

      {tab === 'analytics' && <CampaignAnalytics />}
      {tab === 'integrations' && <IntegrationHub instances={instances} />}

      {tab === 'contacts' && <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <Card><CardContent className="space-y-4 p-5"><h2 className="font-semibold text-foreground">Add contact</h2>
          <label className={labelClass}>Instance<select className={inputClass} value={contactForm.instanceId} onChange={(e) => setContactForm({ ...contactForm, instanceId: e.target.value })}><option value="">All / unassigned</option>{instances.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
          {['name','phone','email','company','tags'].map((field) => <label key={field} className={labelClass}>{field[0].toUpperCase()+field.slice(1)}<input className={inputClass} value={(contactForm as any)[field]} onChange={(e) => setContactForm({ ...contactForm, [field]: e.target.value })} placeholder={field === 'tags' ? 'Lead, VIP' : ''} /></label>)}
          <label className={labelClass}>Notes<textarea className={inputClass} rows={3} value={contactForm.notes} onChange={(e) => setContactForm({ ...contactForm, notes: e.target.value })} /></label>
          <Button className="w-full" onClick={() => act(() => apiClient.post('/crm/contacts', { ...contactForm, tags: splitList(contactForm.tags) }), 'Contact save ho gaya.')}>Save contact</Button>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border p-3 text-sm text-foreground hover:border-primary"><Upload className="h-4 w-4" />Import CSV / Excel<input className="hidden" type="file" accept=".csv,.xlsx" onChange={(e) => e.target.files?.[0] && importContacts(e.target.files[0])} /></label>
          <div className="border-t border-border pt-4"><label className={labelClass}>New segment/group<input className={inputClass} value={groupName} onChange={(e) => setGroupName(e.target.value)} /></label><Button variant="outline" className="mt-2 w-full" onClick={() => act(() => apiClient.post('/crm/groups', { name: groupName, contactIds: selectedContacts }), 'Group create ho gaya.')}>Create from selected</Button></div>
        </CardContent></Card>
        <Card><CardContent className="p-0"><div className="flex items-center justify-between border-b border-border p-4"><div><h2 className="font-semibold text-foreground">Contacts ({contacts.length})</h2><p className="text-xs text-muted-foreground">Segments: {groups.map((g) => `${g.name} (${g._count?.members || 0})`).join(', ') || 'none'}</p></div>{selectedContacts.length > 1 && <Button variant="outline" onClick={() => act(() => apiClient.post('/crm/contacts/merge', { targetId: selectedContacts[0], sourceIds: selectedContacts.slice(1) }), 'Duplicate contacts merge ho gaye.')}>Merge selected</Button>}</div>
          <div className="max-h-[680px] overflow-auto">{contacts.map((c) => <div key={c.id} className="grid grid-cols-[32px_1fr_auto] items-center gap-3 border-b border-border p-4"><input type="checkbox" checked={selectedContacts.includes(c.id)} onChange={(e) => setSelectedContacts(e.target.checked ? [...selectedContacts, c.id] : selectedContacts.filter((id) => id !== c.id))} /><div><div className="font-medium text-foreground">{c.name || c.phone}</div><div className="text-xs text-muted-foreground">{c.phone} · {c.company || 'No company'} · {c.tags?.join(', ') || 'No tags'}</div><div className="mt-1 text-[11px] text-muted-foreground">Messages {c.messageCount} · Last reply {c.lastReplyAt ? new Date(c.lastReplyAt).toLocaleString() : '—'}</div></div><button className={`rounded px-2 py-1 text-xs ${c.isOptedOut ? 'bg-primary/5 text-foreground' : 'bg-muted text-foreground'}`} onClick={() => act(() => apiClient.put(`/crm/contacts/${c.id}`, { isOptedOut: !c.isOptedOut }), c.isOptedOut ? 'Contact opted in.' : 'Contact opted out.')}>{c.isOptedOut ? 'DNC' : 'Active'}</button></div>)}</div>
        </CardContent></Card>
      </div>}

      {tab === 'templates' && <div className="grid gap-5 xl:grid-cols-[430px_1fr]"><Card><CardContent className="space-y-4 p-5"><h2 className="font-semibold text-foreground">Reusable template</h2>
        <div className="grid grid-cols-2 gap-3"><label className={labelClass}>Name<input className={inputClass} value={templateForm.name} onChange={(e) => setTemplateForm({...templateForm,name:e.target.value})}/></label><label className={labelClass}>Category<input className={inputClass} value={templateForm.category} onChange={(e) => setTemplateForm({...templateForm,category:e.target.value})}/></label><label className={labelClass}>Type<select className={inputClass} value={templateForm.type} onChange={(e) => setTemplateForm({...templateForm,type:e.target.value})}>{['TEXT','IMAGE','VIDEO','AUDIO','DOCUMENT','POLL','BUTTON','LIST'].map(v=><option key={v}>{v}</option>)}</select></label><label className={labelClass}>Language<input className={inputClass} value={templateForm.language} onChange={(e) => setTemplateForm({...templateForm,language:e.target.value})}/></label></div>
        <label className={labelClass}>Message<textarea className={inputClass} rows={6} value={templateForm.content} onChange={(e) => setTemplateForm({...templateForm,content:e.target.value})} placeholder="Hello {{name}}, welcome to {{company}}"/></label><label className={labelClass}>Media URL<input className={inputClass} value={templateForm.mediaUrl} onChange={(e) => setTemplateForm({...templateForm,mediaUrl:e.target.value})}/></label><label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={templateForm.isQuickReply} onChange={(e) => setTemplateForm({...templateForm,isQuickReply:e.target.checked})}/>Quick reply</label>
        <label className={labelClass}>Preview variables<textarea className={inputClass} rows={3} value={previewValues} onChange={(e)=>setPreviewValues(e.target.value)}/></label><div className="rounded-lg bg-background p-3 text-sm text-foreground whitespace-pre-wrap">{renderedPreview || 'Preview'}</div><Button className="w-full" onClick={()=>act(()=>apiClient.post('/crm/templates',templateForm),'Template save ho gaya.')}>Save template</Button>
      </CardContent></Card><div className="grid content-start gap-3 md:grid-cols-2">{templates.map((t)=><Card key={t.id}><CardContent className="space-y-3 p-4"><div className="flex justify-between"><div><h3 className="font-medium text-foreground">{t.name}</h3><p className="text-xs text-muted-foreground">{t.category} · {t.type} · {t.language} · v{t.version}{t.isQuickReply?' · Quick reply':''}</p></div><span className="text-[10px] text-muted-foreground">{t.wabaStatus}</span></div><p className="whitespace-pre-wrap text-sm text-foreground">{t.content}</p><Button variant="outline" size="sm" onClick={()=>act(()=>apiClient.post(`/crm/templates/${t.id}/duplicate`), 'Template duplicate ho gaya.')}>Duplicate</Button></CardContent></Card>)}</div></div>}

      {tab === 'campaigns' && <CampaignAdvanced value={campaignForm} onChange={setCampaignForm} groups={groups} />}
      {tab === 'campaigns' && <div className="space-y-5"><Card><CardContent className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4"><label className={labelClass}>Campaign name<input className={inputClass} value={campaignForm.name} onChange={(e)=>setCampaignForm({...campaignForm,name:e.target.value})}/></label><label className={labelClass}>Instance<select className={inputClass} value={campaignForm.instanceId} onChange={(e)=>setCampaignForm({...campaignForm,instanceId:e.target.value})}>{instances.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label><label className={labelClass}>Template<select className={inputClass} value={campaignForm.templateId} onChange={(e)=>{const t=templates.find(x=>x.id===e.target.value);setCampaignForm({...campaignForm,templateId:e.target.value,type:t?.type||campaignForm.type,content:t?.content||campaignForm.content})}}><option value="">Custom message</option>{templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label className={labelClass}>Speed / minute<input className={inputClass} type="number" min="1" max="120" value={campaignForm.speedPerMinute} onChange={(e)=>setCampaignForm({...campaignForm,speedPerMinute:e.target.value})}/></label><label className={`${labelClass} md:col-span-2`}>Message<textarea className={inputClass} rows={4} value={campaignForm.content} onChange={(e)=>setCampaignForm({...campaignForm,content:e.target.value})}/></label><label className={`${labelClass} md:col-span-2`}>Manual recipients (comma/new line)<textarea className={inputClass} rows={4} value={campaignForm.recipients} onChange={(e)=>setCampaignForm({...campaignForm,recipients:e.target.value})} placeholder="923001234567"/></label><label className={labelClass}>Schedule (optional)<input className={inputClass} type="datetime-local" value={campaignForm.scheduledAt} onChange={(e)=>setCampaignForm({...campaignForm,scheduledAt:e.target.value})}/></label><label className="flex items-end gap-2 text-sm text-foreground"><input id="allContacts" type="checkbox"/> Include all active contacts</label><div className="flex items-end xl:col-span-2"><Button className="w-full" onClick={()=>act(()=>apiClient.post('/crm/campaigns',{...campaignForm,recipients:splitList(campaignForm.recipients),allContacts:(document.getElementById('allContacts') as HTMLInputElement)?.checked,speedPerMinute:Number(campaignForm.speedPerMinute),scheduledAt:campaignForm.scheduledAt||null}),'Campaign draft create ho gaya.')}>Create draft</Button></div></CardContent></Card>
        <div className="grid gap-4 lg:grid-cols-2">{campaigns.map(c=><Card key={c.id}><CardContent className="space-y-3 p-5"><div className="flex items-start justify-between"><div><h3 className="font-semibold text-foreground">{c.name}</h3><p className="text-xs text-muted-foreground">{c.instance?.name} · {c.type} · {c.speedPerMinute}/min</p></div><span className="rounded bg-muted px-2 py-1 text-xs text-foreground">{c.status}</span></div><div className="grid grid-cols-4 gap-2 text-center text-xs"><Metric label="Total" value={c.totalRecipients}/><Metric label="Sent" value={c.sentCount}/><Metric label="Read" value={c.readCount}/><Metric label="Replied" value={c.repliedCount}/><Metric label="Delivered" value={c.deliveredCount}/><Metric label="Failed" value={c.failedCount}/><Metric label="Skipped" value={c.skippedCount}/><Metric label="Queued" value={c.queuedCount}/></div><div className="flex flex-wrap gap-2"><Button size="sm" onClick={()=>act(()=>apiClient.post(`/crm/campaigns/${c.id}/launch`),'Campaign launch/schedule ho gayi.')}>Launch</Button><Button size="sm" variant="outline" onClick={()=>act(()=>apiClient.post(`/crm/campaigns/${c.id}/${c.status==='PAUSED'?'resume':'pause'}`),c.status==='PAUSED'?'Campaign resumed.':'Campaign paused.')}>{c.status==='PAUSED'?'Resume':'Pause'}</Button><Button size="sm" variant="outline" onClick={()=>act(()=>apiClient.post(`/crm/campaigns/${c.id}/retry-failed`),'Failed recipients retry queue mein hain.')}>Retry failed</Button><Button size="sm" variant="outline" onClick={()=>act(()=>apiClient.post(`/crm/campaigns/${c.id}/duplicate`),'Campaign duplicate ho gayi.')}>Duplicate</Button></div></CardContent></Card>)}</div>
      </div>}

      {tab === 'automation' && <div className="grid gap-5 xl:grid-cols-3"><Card><CardContent className="space-y-3 p-5"><h2 className="font-semibold text-foreground">AI provider</h2>{Object.keys(providerForm).map(k=><label key={k} className={labelClass}>{k}<input className={inputClass} type={k==='apiKey'?'password':'text'} value={(providerForm as any)[k]} onChange={e=>setProviderForm({...providerForm,[k]:e.target.value})}/></label>)}<Button className="w-full" onClick={()=>act(()=>apiClient.post('/crm/ai-providers',{...providerForm,isDefault:true}),'Encrypted AI provider save ho gaya.')}>Save provider</Button><div className="text-xs text-muted-foreground">{providers.map(p=><div key={p.id}>{p.name} · {p.model}</div>)}</div></CardContent></Card>
        <Card><CardContent className="space-y-3 p-5"><h2 className="font-semibold text-foreground">Knowledge base</h2><label className={labelClass}>Name<input className={inputClass} value={kbForm.name} onChange={e=>setKbForm({...kbForm,name:e.target.value})}/></label><label className={labelClass}>Document title<input className={inputClass} value={kbForm.title} onChange={e=>setKbForm({...kbForm,title:e.target.value})}/></label><label className={labelClass}>FAQs / knowledge<textarea className={inputClass} rows={8} value={kbForm.content} onChange={e=>setKbForm({...kbForm,content:e.target.value})}/></label><Button className="w-full" onClick={()=>act(()=>apiClient.post('/crm/knowledge-bases',{name:kbForm.name,documents:[{title:kbForm.title,content:kbForm.content}]}),'Knowledge base create ho gayi.')}>Create knowledge base</Button><div className="text-xs text-muted-foreground">{knowledgeBases.map(k=><div key={k.id}>{k.name} · {k.documents?.length||0} docs</div>)}</div></CardContent></Card>
        <Card><CardContent className="space-y-3 p-5"><h2 className="font-semibold text-foreground">Automation rule</h2><label className={labelClass}>Name<input className={inputClass} value={automationForm.name} onChange={e=>setAutomationForm({...automationForm,name:e.target.value})}/></label><div className="grid grid-cols-2 gap-2"><label className={labelClass}>Instance<select className={inputClass} value={automationForm.instanceId} onChange={e=>setAutomationForm({...automationForm,instanceId:e.target.value})}>{instances.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label><label className={labelClass}>Type<select className={inputClass} value={automationForm.type} onChange={e=>setAutomationForm({...automationForm,type:e.target.value})}>{['KEYWORD','WELCOME','AWAY','AI','WEBHOOK'].map(v=><option key={v}>{v}</option>)}</select></label></div><label className={labelClass}>Keywords<input className={inputClass} value={automationForm.keywords} onChange={e=>setAutomationForm({...automationForm,keywords:e.target.value})}/></label><label className={labelClass}>Reply / system instruction<textarea className={inputClass} rows={4} value={automationForm.responseText} onChange={e=>setAutomationForm({...automationForm,responseText:e.target.value})}/></label><label className={labelClass}>AI provider<select className={inputClass} value={automationForm.aiProviderId} onChange={e=>setAutomationForm({...automationForm,aiProviderId:e.target.value})}><option value="">None</option>{providers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className={labelClass}>Knowledge base<select className={inputClass} value={automationForm.knowledgeBaseId} onChange={e=>setAutomationForm({...automationForm,knowledgeBaseId:e.target.value})}><option value="">None</option>{knowledgeBases.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select></label><label className={labelClass}>Webhook URL<input className={inputClass} value={automationForm.webhookUrl} onChange={e=>setAutomationForm({...automationForm,webhookUrl:e.target.value})}/></label><div className="grid grid-cols-2 gap-2"><label className={labelClass}>Hours start<input className={inputClass} type="time" value={automationForm.start} onChange={e=>setAutomationForm({...automationForm,start:e.target.value})}/></label><label className={labelClass}>Hours end<input className={inputClass} type="time" value={automationForm.end} onChange={e=>setAutomationForm({...automationForm,end:e.target.value})}/></label></div><label className="flex gap-2 text-sm text-foreground"><input type="checkbox" checked={automationForm.handoffOnMatch} onChange={e=>setAutomationForm({...automationForm,handoffOnMatch:e.target.checked})}/>Human handoff on match</label><Button className="w-full" onClick={()=>act(()=>apiClient.post('/crm/automations',{...automationForm,keywords:splitList(automationForm.keywords),businessHours:{start:automationForm.start,end:automationForm.end,timezone:'Asia/Karachi',days:['mon','tue','wed','thu','fri']},systemPrompt:automationForm.type==='AI'?automationForm.responseText:null,responseText:automationForm.type==='AI'?null:automationForm.responseText}),'Automation rule active ho gaya.')}>Create rule</Button></CardContent></Card>
        <div className="xl:col-span-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{automations.map(a=><Card key={a.id}><CardContent className="p-4"><div className="flex justify-between"><div><h3 className="font-medium text-foreground">{a.name}</h3><p className="text-xs text-muted-foreground">{a.type} · {a._count?.runs||0} runs</p></div><button className={a.enabled?'text-secondary-foreground':'text-muted-foreground'} onClick={()=>act(()=>apiClient.put(`/crm/automations/${a.id}`,{enabled:!a.enabled}),a.enabled?'Automation disabled.':'Automation enabled.')}>{a.enabled?'ON':'OFF'}</button></div></CardContent></Card>)}</div>
      </div>}

      {tab === 'inbox' && <div className="grid min-h-[650px] gap-4 lg:grid-cols-[330px_1fr_280px]"><Card><CardContent className="p-0"><div className="border-b border-border p-4 font-semibold text-foreground">Conversations</div>{conversations.map(c=><button key={c.id} onClick={()=>openConversation(c)} className={`w-full border-b border-border p-4 text-left hover:bg-muted ${selectedConversation?.id===c.id?'bg-muted':''}`}><div className="flex justify-between"><span className="font-medium text-foreground">{c.contact?.name||c.chatJid}</span><span className="text-[10px] text-muted-foreground">{c.status}</span></div><p className="text-xs text-muted-foreground">{c.contact?.phone||c.chatJid} · {c.priority}</p><p className="mt-1 text-[11px] text-muted-foreground">{c.assignee?.name||'Unassigned'}</p></button>)}</CardContent></Card>
        <Card><CardContent className="flex h-full flex-col p-0">{selectedConversation?<><div className="border-b border-border p-4"><h2 className="font-semibold text-foreground">{selectedConversation.contact?.name||selectedConversation.chatJid}</h2><p className="text-xs text-muted-foreground">Complete conversation history{presence.length ? ` · ${presence.map((p) => `${p.name} ${p.state}`).join(', ')}` : ''}</p></div><div className="flex-1 space-y-3 overflow-auto p-4">{messages.map(m=><div key={m.id} className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${m.direction==='OUTBOUND'?'ml-auto bg-primary/5 text-secondary-foreground':'bg-muted text-foreground'}`}><div className="whitespace-pre-wrap">{m.content||`[${m.type}]`}</div><div className="mt-1 text-[10px] opacity-60">{m.status} · {new Date(m.createdAt).toLocaleString()}</div></div>)}</div><div className="flex gap-2 border-t border-border p-3"><textarea className={inputClass} rows={2} value={reply} onFocus={()=>apiClient.post(`/crm/conversations/${selectedConversation.id}/presence`,{state:'online'}).catch(()=>undefined)} onChange={e=>{setReply(e.target.value);apiClient.post(`/crm/conversations/${selectedConversation.id}/presence`,{state:'typing'}).catch(()=>undefined)}} placeholder="Reply..."/><Button onClick={()=>act(async()=>{await apiClient.post(`/crm/conversations/${selectedConversation.id}/lock`);await apiClient.post(`/crm/conversations/${selectedConversation.id}/send`,{content:reply});setReply('');await openConversation(selectedConversation)},'Reply queued.')}><Send className="h-4 w-4"/></Button></div></>:<div className="m-auto text-muted-foreground">Select a conversation</div>}</CardContent></Card>
        <Card><CardContent className="space-y-4 p-4">{selectedConversation&&<><h3 className="font-semibold text-foreground">Customer & workflow</h3><label className={labelClass}>Status<select className={inputClass} value={selectedConversation.status} onChange={e=>act(()=>apiClient.patch(`/crm/conversations/${selectedConversation.id}`,{status:e.target.value}),'Status updated.')}><option>OPEN</option><option>PENDING</option><option>RESOLVED</option></select></label><label className={labelClass}>Priority<select className={inputClass} value={selectedConversation.priority} onChange={e=>act(()=>apiClient.patch(`/crm/conversations/${selectedConversation.id}`,{priority:e.target.value}),'Priority updated.')}><option>LOW</option><option>NORMAL</option><option>HIGH</option><option>URGENT</option></select></label><label className={labelClass}>Assign<select className={inputClass} value={selectedConversation.assigneeId||''} onChange={e=>act(()=>apiClient.patch(`/crm/conversations/${selectedConversation.id}`,{assigneeId:e.target.value||null}),'Conversation assigned.')}><option value="">Unassigned</option>{team.map(t=>t.member&&<option key={t.member.id} value={t.member.id}>{t.member.name}</option>)}</select></label><button className={`w-full rounded-lg p-2 text-sm ${selectedConversation.aiEnabled?'bg-primary/5 text-foreground':'bg-primary/5 text-foreground'}`} onClick={()=>act(()=>apiClient.patch(`/crm/conversations/${selectedConversation.id}`,{aiEnabled:!selectedConversation.aiEnabled}),selectedConversation.aiEnabled?'AI stopped for chat.':'AI enabled for chat.')}>{selectedConversation.aiEnabled?'AI active — click to stop':'AI stopped — click to enable'}</button><label className={labelClass}>Internal note<textarea className={inputClass} rows={4} value={note} onChange={e=>setNote(e.target.value)}/></label><Button variant="outline" className="w-full" onClick={()=>act(()=>apiClient.post(`/crm/conversations/${selectedConversation.id}/notes`,{body:note}),'Internal note added.')}>Add note</Button><div className="space-y-2">{selectedConversation.notes?.map((n:any)=><div key={n.id} className="rounded bg-background p-2 text-xs text-foreground">{n.body}<div className="text-muted-foreground">{n.user?.name}</div></div>)}</div></>}</CardContent></Card></div>}

      {tab === 'team' && <div className="grid gap-5 lg:grid-cols-[380px_1fr]"><Card><CardContent className="space-y-3 p-5"><h2 className="font-semibold text-foreground">Add team member</h2>{['name','email','password'].map(k=><label key={k} className={labelClass}>{k}<input className={inputClass} type={k==='password'?'password':'text'} value={(teamForm as any)[k]} onChange={e=>setTeamForm({...teamForm,[k]:e.target.value})}/></label>)}<label className={labelClass}>Role<select className={inputClass} value={teamForm.role} onChange={e=>setTeamForm({...teamForm,role:e.target.value})}><option>ADMIN</option><option>AGENT</option><option>VIEWER</option></select></label><Button className="w-full" onClick={()=>act(()=>apiClient.post('/crm/team',teamForm),'Team member add ho gaya.')}>Add member</Button></CardContent></Card><div className="space-y-4"><Card><CardContent className="p-0">{team.map(t=><div key={t.id} className="flex items-center justify-between border-b border-border p-4"><div><div className="font-medium text-foreground">{t.member?.name}</div><div className="text-xs text-muted-foreground">{t.member?.email}</div></div><span className="rounded bg-muted px-2 py-1 text-xs text-foreground">{t.role}</span></div>)}</CardContent></Card><Card><CardContent className="p-5"><h2 className="mb-4 font-semibold text-foreground">Supervisor performance</h2><div className="grid gap-3 sm:grid-cols-2">{performance.map(p=><div key={p.member.id} className="rounded-lg bg-background p-3"><div className="font-medium text-foreground">{p.member.name}</div><div className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground"><span>Assigned {p.assigned}</span><span>Open {p.open}</span><span>Resolved {p.resolved}</span><span>Sent {p.messagesSent}</span></div></div>)}</div></CardContent></Card></div></div>}
    </div>
  );
}

function CampaignAdvanced({ value, onChange, groups }: { value: any; onChange: (value: any) => void; groups: any[] }) {
  return <Card><CardContent className="grid gap-3 p-4 md:grid-cols-4">
    <label className={labelClass}>Message type<select className={inputClass} value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value })}>{['TEXT','IMAGE','VIDEO','AUDIO','DOCUMENT','POLL','BUTTON','LIST'].map((type) => <option key={type}>{type}</option>)}</select></label>
    <label className={labelClass}>Media URL<input className={inputClass} value={value.mediaUrl} onChange={(e) => onChange({ ...value, mediaUrl: e.target.value })} placeholder="Image, video or document URL" /></label>
    <label className={labelClass}>Poll options / button labels<input className={inputClass} value={value.options} onChange={(e) => onChange({ ...value, options: e.target.value })} placeholder="Yes, No" /></label>
    <label className={labelClass}>Contact segments<select multiple className={`${inputClass} min-h-10`} value={value.groupIds} onChange={(e) => onChange({ ...value, groupIds: Array.from(e.target.selectedOptions).map((option) => option.value) })}>{groups.map((group) => <option key={group.id} value={group.id}>{group.name} ({group._count?.members || 0})</option>)}</select></label>
  </CardContent></Card>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded bg-background p-2"><div className="text-base font-semibold text-foreground">{value || 0}</div><div className="text-muted-foreground">{label}</div></div>;
}


