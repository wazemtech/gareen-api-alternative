'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useInstances } from '../../hooks/use-instances';
import { apiClient } from '../../lib/api-client';
import { WANavRail } from '../../components/whatsapp/wa-nav-rail';
import { WAChatsSidebar } from '../../components/whatsapp/wa-chats-sidebar';
import { WAChatWindow } from '../../components/whatsapp/wa-chat-window';
import { WAComposer } from '../../components/whatsapp/wa-composer';
import { WAChatContextMenu } from '../../components/whatsapp/wa-chat-context-menu';
import type { ContactItem, MessageItem } from '../../components/data/whatsapp-types';
import type { DroppedFile } from '../../components/whatsapp/wa-drag-drop';
import { ChatTools } from '../../components/chat-tools';
import ChatLogs from '../../components/chat-logs';
import './whatsapp.css';

const normalize=(jid:string)=>{
  const value=jid?.match(/([^\s()]+@(?:lid|s\.whatsapp\.net|g\.us|newsletter))/)?.[1]||jid||'';
  if(value.includes('@'))return value.replace(/:\d+@/,'@').replace('@c.us','@s.whatsapp.net');
  const digits=value.replace(/\D/g,'');return (digits.startsWith('0')&&digits.length===11?'92'+digits.slice(1):digits)+'@s.whatsapp.net';
};
const readSeen=(instanceId:string):Record<string,number>=>{try{return JSON.parse(localStorage.getItem('gareen_chat_seen_'+instanceId)||'{}')}catch{return {}}};
const formatPhone=(digits:string)=>digits.startsWith('91')&&digits.length===12?`+91 ${digits.slice(2,7)} ${digits.slice(7)}`:digits.startsWith('92')&&digits.length===12?`+92 ${digits.slice(2,5)} ${digits.slice(5)}`:`+${digits}`;
type ContactCache={avatars:Record<string,string>;names:Record<string,string>;phones:Record<string,string>;resolved:Record<string,true>};
const emptyContactCache=():ContactCache=>({avatars:{},names:{},phones:{},resolved:{}});
const contactCacheKey=(instanceId:string)=>'gareen_contact_cache_v4_'+instanceId;
const readContactCache=(instanceId:string):ContactCache=>{try{return {...emptyContactCache(),...JSON.parse(localStorage.getItem(contactCacheKey(instanceId))||'{}')}}catch{return emptyContactCache()}};

export default function WhatsAppWebPage(){
  const {data:instances=[]}=useInstances();
  const [instanceId,setInstanceId]=useState('');
  const [rows,setRows]=useState<any[]>([]);
  const [chats,setChats]=useState<any[]>([]);
  const [activeId,setActiveId]=useState('');
  const [logs,setLogs]=useState(false);
  const [error,setError]=useState('');
  const [contactInfo,setContactInfo]=useState<any>(null);
  const [requestedTool,setRequestedTool]=useState<{kind:string;sequence:number}>();
  const [busy,setBusy]=useState(false);
  const [labels,setLabels]=useState<Array<{chatId:string;favourite:boolean;lists:string[]}>>([]);
  useEffect(()=>{setLabels([]);if(instanceId)apiClient.get('/instances/'+instanceId+'/chat-labels').then(r=>setLabels(r.data.data)).catch(e=>setError(e.message))},[instanceId]);
  const [hasOlder,setHasOlder]=useState(false);
  const historyPage=useRef(1);
  const [files,setFiles]=useState<DroppedFile[]|null>(null);
  const [menu,setMenu]=useState<{x:number;y:number;jid:string}|null>(null);
  const [urls,setUrls]=useState<Record<string,string>>({});
  const [avatarUrls,setAvatarUrls]=useState<Record<string,string>>({});
  const [contactNames,setContactNames]=useState<Record<string,string>>({});
  const [contactPhones,setContactPhones]=useState<Record<string,string>>({});
  const [avatarResolved,setAvatarResolved]=useState<Record<string,true>>({});
  const [cacheOwnerId,setCacheOwnerId]=useState('');
  const [profileRevision,setProfileRevision]=useState(0);
  const [seenAt,setSeenAt]=useState<Record<string,number>>({});
  const generation=useRef(0), attempted=useRef(new Set<string>()), avatarAttempted=useRef(new Set<string>()), owned=useRef(new Set<string>());
  const instance=instances.find(i=>i.id===instanceId);
  useEffect(()=>{if(!instances.some(i=>i.id===instanceId))setInstanceId(instances.find(i=>i.status==='CONNECTED')?.id||instances[0]?.id||'')},[instances,instanceId]);
  const load=async(id=instanceId,version=generation.current)=>{if(!id)return;try{
    const [messages,conversations]=await Promise.all([apiClient.get('/instances/'+id+'/messages?limit=500'),apiClient.get('/crm/conversations',{params:{instanceId:id}})]);
    if(version===generation.current){
      const latest=messages.data.data?.messages||[];
      setRows(prev=>historyPage.current===1?latest:[...latest,...prev.filter(row=>!latest.some((item:any)=>item.id===row.id))]);
      setHasOlder((messages.data.data?.pagination?.total||0)>historyPage.current*500);
      setChats(conversations.data.data||[]);
    }
  }catch(e:any){if(version===generation.current)setError(e.response?.data?.error?.message||e.message)}};
  useEffect(()=>{
    const version=++generation.current;historyPage.current=1;setHasOlder(false);setRows([]);setChats([]);setActiveId('');setUrls({});
    const cached=instanceId?readContactCache(instanceId):emptyContactCache();setAvatarUrls(cached.avatars);setContactNames(cached.names);setContactPhones(cached.phones);setAvatarResolved(cached.resolved);setCacheOwnerId(instanceId);setSeenAt(instanceId?readSeen(instanceId):{});attempted.current.clear();avatarAttempted.current=new Set(Object.keys(cached.resolved));
    for(const url of owned.current)URL.revokeObjectURL(url);owned.current.clear();if(!instanceId)return;
    void load(instanceId,version);
    const socket=io(process.env.NEXT_PUBLIC_SOCKET_URL||'http://localhost:3001',{auth:{token:localStorage.getItem('gareen_token')},transports:['websocket','polling']});
    socket.on('connect',()=>socket.emit('subscribe:instance',instanceId));
    const refresh=()=>void load(instanceId,version);
    for(const event of ['message.received','message:interactive_reply','message:status_update'])socket.on(event,refresh);
    socket.on('contact:updated',(data:{jid?:string;phone?:string|null;profileChanged?:boolean;identityChanged?:boolean})=>{
      const ids=[data?.jid?normalize(data.jid):'',data?.phone?normalize(data.phone):''].filter(Boolean);
      if(!ids.length)return;
      const updatedJid=data.jid,updatedPhone=data.phone;
      if(updatedJid&&updatedPhone)setContactPhones(prev=>({...prev,[normalize(updatedJid)]:normalize(updatedPhone)}));
      if(data.profileChanged){
        for(const id of ids)avatarAttempted.current.delete(id);
        setAvatarResolved(prev=>{const next={...prev};for(const id of ids)delete next[id];return next});
        setAvatarUrls(prev=>{const next={...prev};for(const id of ids)delete next[id];return next});
        setProfileRevision(value=>value+1);
      }
    });
    const timer=setInterval(refresh,5000);return()=>{generation.current++;clearInterval(timer);socket.disconnect()};
  },[instanceId]);
  useEffect(()=>{if(instanceId&&cacheOwnerId===instanceId)localStorage.setItem(contactCacheKey(instanceId),JSON.stringify({avatars:avatarUrls,names:contactNames,phones:contactPhones,resolved:avatarResolved}))},[instanceId,cacheOwnerId,avatarUrls,contactNames,contactPhones,avatarResolved]);
  useEffect(()=>()=>{for(const url of owned.current)URL.revokeObjectURL(url)},[]);
  const contacts=useMemo(()=>{
    const aliases=new Map<string,string>();
    for(const [sourceJid,phone] of Object.entries(contactPhones)){
      const canonical=normalize(phone);const source=normalize(sourceJid);
      if(canonical&&source){aliases.set(source,canonical);aliases.set(canonical,canonical)}
    }
    for(const c of chats){
      const jid = normalize(c.chatJid);
      if(c.contact?.phone){
        const cleanPhone = c.contact.phone.replace(/\D/g, '');
        if (cleanPhone && cleanPhone.length <= 15 && !cleanPhone.endsWith('lid') && cleanPhone !== jid.split('@')[0] && !cleanPhone.startsWith('120363')) {
          const canonical = normalize(cleanPhone);
          aliases.set(jid, canonical);
          aliases.set(canonical, canonical);
        }
      }
    }
    const key=(jid:string)=>aliases.get(normalize(jid))||normalize(jid);
    const map=new Map<string,ContactItem>();
    const make=(jid:string,name?:string):ContactItem=>{
      const canonicalJid=aliases.get(normalize(jid))||normalize(jid);
      const isNewsletter = canonicalJid.endsWith('@newsletter');
      const isGroup = canonicalJid.endsWith('@g.us');
      const isLid = canonicalJid.endsWith('@lid');
      const sourceJid=Object.keys(contactPhones).find(source=>normalize(contactPhones[source])===canonicalJid||normalize(source)===canonicalJid)||canonicalJid;
      const resolvedName=name?.trim()||contactNames[sourceJid]?.trim()||contactNames[canonicalJid]?.trim()||contactNames[jid]?.trim();
      const resolvedPhone=contactPhones[sourceJid]||contactPhones[canonicalJid]||contactPhones[jid]||'';

      let formattedNum = '';
      if (!isNewsletter && !isGroup) {
        const cleanDigits = (resolvedPhone || (!isLid ? canonicalJid.split('@')[0] : '')).replace(/\D/g, '');
        if (cleanDigits && cleanDigits.length >= 7 && cleanDigits.length <= 15) {
          formattedNum = formatPhone(cleanDigits);
        }
      }

      let label = '';
      if (isNewsletter) {
        label = resolvedName || 'WhatsApp Channel';
      } else if (isGroup) {
        label = resolvedName || 'WhatsApp Group';
      } else if (resolvedName) {
        label = resolvedName;
      } else if (formattedNum) {
        label = formattedNum;
      } else if (isLid) {
        label = 'WhatsApp Contact';
      } else {
        label = 'Contact';
      }

      const hasRealName = Boolean(resolvedName) && !/^\d+(?:@|$)/.test(resolvedName);
      return {
        id:canonicalJid,
        destinationJid:canonicalJid,
        phone:formattedNum || (isNewsletter ? 'Channel' : isGroup ? 'Group' : canonicalJid),
        displayName:label,
        avatarInitials:isNewsletter ? '📢' : isGroup ? '👥' : (hasRealName ? resolvedName.charAt(0).toLocaleUpperCase() : ''),
        avatarColor:'',
        avatarUrl:avatarUrls[sourceJid]||avatarUrls[canonicalJid]||avatarUrls[jid],
        lastMessage:'',
        lastMessageTime:'',
        lastMessageStatus:'SENT',
        unreadCount:0,
        isOnline:false,
        isGroup:isGroup,
        messages:[]
      };
    };
    for(const c of chats)map.set(key(c.chatJid),make(key(c.chatJid),c.contact?.name));
    for(const row of [...rows].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt))){
      const raw=row.direction==='INBOUND'?row.fromJid:row.toJid;if(!raw||raw==='me')continue;const jid=key(raw);const c=map.get(jid)||make(jid);
      let payload:any={};try{payload=JSON.parse(row.rawMessage||'{}')}catch{}
      const media=payload.documentMessage||payload.imageMessage||payload.videoMessage;
      const unsupportedLabels:Record<string,string>={IMAGE:'Photo',VIDEO:'Video',AUDIO:'Audio',VOICE:'Voice message',DOCUMENT:'Document',STICKER:'Sticker',LOCATION:'Location',CONTACT:'Contact',POLL:'Poll',BUTTON:'Interactive reply',LIST:'List reply'};
      const isRevoked=String(row.errorMessage||'').startsWith('REVOKED:');
      const cleanContent=isRevoked?'This message was deleted':row.content==='[Unsupported message]'?(unsupportedLabels[row.type]||'WhatsApp message'):(row.content||unsupportedLabels[row.type]||'');
      const msg:MessageItem={id:row.id,messageId:row.messageId,toJid:row.toJid,fromJid:row.fromJid,direction:row.direction,type:isRevoked?'TEXT':row.type,status:row.status,content:cleanContent,timestamp:new Date(row.createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),mediaUrl:isRevoked?undefined:urls[row.id],reaction:payload._localReaction||'',fileName:payload.documentMessage?.fileName,caption:media?.caption};
      c.messages.push(msg);c.lastMessage=msg.content||'['+msg.type+']';c.lastMessageTime=msg.timestamp;c.lastMessageStatus=msg.status;map.delete(jid);map.set(jid,c);
      if(row.direction==='INBOUND'&&row.status!=='READ'&&Date.parse(row.createdAt)>(seenAt[jid]||0))c.unreadCount++;
    }return [...map.values()].reverse();
  },[rows,chats,urls,avatarUrls,contactNames,contactPhones,seenAt]);
  useEffect(()=>{
    if(!instanceId||!contacts.length)return;const version=generation.current;
    const targetFor=(contact:ContactItem)=>{
      const match=chats.find(chat=>normalize(chat.chatJid)===contact.id);
      const chatJid=match?.chatJid?normalize(match.chatJid):contact.id;
      const storedPhone=match?.contact?.phone?normalize(match.contact.phone):'';
      const sameAsLid=chatJid.endsWith('@lid')&&storedPhone.split('@')[0]===chatJid.split('@')[0];
      return storedPhone&&!sameAsLid?storedPhone:chatJid;
    };
    const pending=contacts.filter(contact=>!avatarAttempted.current.has(contact.id)).slice(0,60);
    if(!pending.length)return;
    pending.forEach(contact=>avatarAttempted.current.add(contact.id));
    setAvatarResolved(prev=>{const next={...prev};for(const contact of pending)next[contact.id]=true;return next});
    void(async()=>{try{
      const targets=new Map(pending.map(contact=>[contact.id,targetFor(contact)]));
      const chatIds=[...new Set(targets.values())].filter(Boolean);
      if(!chatIds.length)return;
      const response=await apiClient.post('/instances/'+instanceId+'/contacts/avatars',{chatIds});
      if(version!==generation.current)return;const found=response.data?.data||{};
      setAvatarUrls(prev=>{const next={...prev};for(const [contactId,target] of targets){const it=found[contactId]||found[target];if(it?.url)next[contactId]=it.url}return next});
      setContactNames(prev=>{const next={...prev};for(const [contactId,target] of targets){const it=found[contactId]||found[target];if(it?.name)next[contactId]=it.name}return next});
      setContactPhones(prev=>{const next={...prev};for(const [contactId,target] of targets){const it=found[contactId]||found[target];if(it?.phone)next[contactId]=it.phone}return next});
    }catch{/* Private or missing profile pictures keep the local fallback. */}})();
  },[instanceId,contacts.length,chats,profileRevision]);
  const active=contacts.find(c=>c.id===activeId);
  const handleAvatarError=(id:string)=>{
    avatarAttempted.current.delete(id);
    setAvatarResolved(prev=>{const next={...prev};delete next[id];return next});
    setAvatarUrls(prev=>{const next={...prev};delete next[id];return next});
    setProfileRevision(value=>value+1);
  };
  const selectContact=(jid:string)=>{
    setActiveId(jid);const now=Date.now();
    setSeenAt(prev=>{const next={...prev,[jid]:now};localStorage.setItem('gareen_chat_seen_'+instanceId,JSON.stringify(next));return next});
    const contact=contacts.find(item=>item.id===jid);
    if(!instance?.holdDeliveryUntilReply&&contact){
      const inboundJids=[...new Set(contact.messages.filter(message=>message.direction==='INBOUND'&&message.fromJid).map(message=>message.fromJid as string))];
      void Promise.all(inboundJids.map(chatId=>apiClient.post('/instances/'+instanceId+'/read-chat',{chatId}).catch(()=>null)));
    }
  };
  const loadOlder=async()=>{
    const version=generation.current;const next=historyPage.current+1;
    try{const response=await apiClient.get('/instances/'+instanceId+'/messages?limit=500&page='+next);if(version!==generation.current)return;
      const older=response.data.data?.messages||[];historyPage.current=next;
      setRows(prev=>[...prev,...older.filter((row:any)=>!prev.some(item=>item.id===row.id))]);
      setHasOlder((response.data.data?.pagination?.total||0)>next*500);
    }catch(e:any){setError(e.message)}
  };
  useEffect(()=>{if(!active)return;const version=generation.current;
    void(async()=>{for(const msg of active.messages){if(version!==generation.current)return;if(!['IMAGE','VIDEO','AUDIO','VOICE','DOCUMENT','STICKER'].includes(msg.type)||attempted.current.has(msg.id))continue;attempted.current.add(msg.id);
      try{const r=await apiClient.get('/instances/'+instanceId+'/messages/'+encodeURIComponent(msg.messageId)+'/download',{responseType:'blob'});if(version!==generation.current)return;const url=URL.createObjectURL(r.data);owned.current.add(url);setUrls(prev=>({...prev,[msg.id]:url}))}catch{/* Stored media label remains visible when download fails. */}
    }})();
  },[activeId,rows,instanceId]);
  const sendText=async(text:string)=>{if(!active||busy)return false;setBusy(true);setError('');try{await apiClient.post('/instances/'+instanceId+'/messages/text',{to:active.destinationJid,text});await load();return true}catch(e:any){setError(e.response?.data?.error?.message||e.message);return false}finally{setBusy(false)}};
  const sendMedia=async(media:{file?:File;caption?:string})=>{if(!active||!media.file)return;setBusy(true);setError('');try{
    const form=new FormData();form.append('file',media.file);const r=await apiClient.post('/instances/'+instanceId+'/upload-file',form,{headers:{'Content-Type':'multipart/form-data'}});
    await apiClient.post('/instances/'+instanceId+'/send-preuploaded',{to:active.destinationJid,mediaId:r.data.data.mediaId,caption:media.caption});await load();
  }catch(e:any){setError(e.response?.data?.error?.message||e.message)}finally{setBusy(false)}};
  const sendSpecial=async(type:string,items?:DroppedFile[])=>{
    if(['CONTACT','POLL','LOCATION','CATALOGUE','QUICK_REPLY'].includes(type)){
      if(type==='CATALOGUE'){window.location.assign('/platform');return}
      if(!active){setError('Select a chat first.');return}
      try{let endpoint='',body:any={to:active.destinationJid};
        if(type==='POLL'){const message=prompt('Poll question');if(!message)return;const choices=prompt('Options, one per line');if(!choices)return;endpoint='messages/poll';body={...body,message,options:choices.split('\n').map(v=>v.trim()).filter(Boolean)}}
        if(type==='CONTACT'){const firstName=prompt('Contact name');if(!firstName)return;const phoneContact=prompt('Contact number with country code');if(!phoneContact)return;endpoint='messages/contact';body={...body,contact:{firstName,phoneContact}}}
        if(type==='LOCATION'){const value=prompt('Latitude,longitude');if(!value)return;const [latitude,longitude]=value.split(',').map(Number);if(!Number.isFinite(latitude)||!Number.isFinite(longitude))throw new Error('Enter two coordinates');endpoint='messages/location';body={...body,latitude,longitude}}
        if(type==='QUICK_REPLY'){const r=await apiClient.get('/crm/templates');const templates=r.data.data||[];const value=prompt('Choose template number:\n'+templates.map((t:any,i:number)=>(i+1)+'. '+t.name).join('\n'));if(!value)return;const template=templates[Number(value)-1];if(!template)throw new Error('Choose a listed template');endpoint='messages/text';body={...body,text:template.content}}
        await apiClient.post('/instances/'+instanceId+'/'+endpoint,body);await load()
      }catch(e:any){setError(e.response?.data?.error?.message||e.message)}return;
    }
    if(!active||!items?.[0])return;
    if(type!=='VOICE'&&type!=='STICKER'){setFiles(items);return;}
    setBusy(true);setError('');
    try {
      const file=items[0].file;
      if(type==='VOICE'){
        const form=new FormData();form.append('to',active.destinationJid);form.append('file',file);
        await apiClient.post('/instances/'+instanceId+'/send-voice-upload',form,{headers:{'Content-Type':'multipart/form-data'}});
      } else {
        const base64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)});
        await apiClient.post('/instances/'+instanceId+'/messages/sticker',{to:active.destinationJid,mediaBase64:base64});
      }
      await load();
    }catch(e:any){setError(e.response?.data?.error?.message||e.message)}finally{setBusy(false);if(items[0].previewUrl?.startsWith('blob:'))URL.revokeObjectURL(items[0].previewUrl)}
  };
  const messageAction=async(actionName:string,msg:MessageItem)=>{if(!active)return;const body:any={chatId:active.destinationJid,idMessage:msg.messageId};let endpoint='';if(actionName==='React'){const value=prompt('Reaction emoji (leave empty to remove)','👍');if(value===null)return;body.reaction=value;endpoint='send-reaction'}if(actionName==='Edit'){const value=prompt('Edit message',msg.content);if(!value)return;body.message=value;endpoint='edit-message'}if(actionName==='Delete'){if(!confirm('Delete this message for everyone?'))return;endpoint='delete-message'}try{await apiClient.post('/instances/'+instanceId+'/'+endpoint,body);await load()}catch(e:any){setError(e.response?.data?.error?.message||e.message)}};
  const saveLabels=async(jid:string,favourite:boolean,lists:string[])=>{try{await apiClient.put('/instances/'+instanceId+'/chat-labels',{chatId:jid,favourite,lists});setLabels(prev=>[...prev.filter(l=>l.chatId!==jid),{chatId:jid,favourite,lists}])}catch(e:any){setError(e.response?.data?.error?.message||e.message)}};
  const action=async(name:string,jid=active?.destinationJid)=>{setMenu(null);if(name==='Close chat'){setActiveId('');return}if(!jid){setError('Select a chat first.');return;}
    jid=contacts.find(contact=>contact.id===jid)?.destinationJid||jid;
    if(name==='Add to favourites'){const saved=labels.find(l=>normalize(contactPhones[normalize(l.chatId)]||l.chatId)===normalize(jid));await saveLabels(saved?.chatId||jid,!saved?.favourite,saved?.lists||[]);return}
    if(name==='New list'||name==='Add to list'){const list=prompt('List name (adds this chat)');if(list?.trim()){const saved=labels.find(l=>l.chatId===jid);await saveLabels(saved?.chatId||jid,!!saved?.favourite,[...new Set([...(saved?.lists||[]),list.trim()])])}return}
    if(name==='Contact info'){try{const r=await apiClient.post('/instances/'+instanceId+'/contacts/info',{chatId:jid});setContactInfo(r.data.data||r.data)}catch(e:any){setError(e.message)}return}
    if(name==='Export chat'){const contact=contacts.find(c=>c.destinationJid===jid);const blob=new Blob([JSON.stringify(contact?.messages||[],null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='chat.json';a.click();URL.revokeObjectURL(url);return}
    const routes:Record<string,[string,any]>={'Unarchive chat':['chats/archive',{archive:false}],'Unpin chat':['chats/pin',{pin:false}],'Unmute notifications':['chats/mute',{mute:false}],'Archive chat':['chats/archive',{archive:true}],'Pin chat':['chats/pin',{pin:true}],'Mute notifications':['chats/mute',{mute:true}],'Clear chat':['chats/clear',{}],'Delete chat':['chats/delete',{}]};
    if(!routes[name]){setError(name==='Contact info'?'Contact: '+jid:name+' is not supported by this API.');return}
    if(['Clear chat','Delete chat'].includes(name)&&!window.confirm(name+' on WhatsApp?'))return;
    try{const [path,body]=routes[name];await apiClient.post('/instances/'+instanceId+'/'+path,{chatId:jid,...body});await load()}catch(e:any){setError(e.response?.data?.error?.message||e.message)}};
  return <div className="flex flex-col gap-2 h-[calc(100dvh-150px)] min-h-[540px]">
    <div className="flex flex-wrap items-center gap-3"><h1 className="font-semibold">Live Chat &amp; Logs</h1><select aria-label="WhatsApp instance" value={instanceId} onChange={e=>setInstanceId(e.target.value)} className="bg-background border border-border rounded px-2 py-1 text-sm">{instances.map(i=><option key={i.id} value={i.id}>{i.name} — {i.phoneNumber||i.status}</option>)}</select><button onClick={()=>setLogs(!logs)} className="text-sm text-secondary-foreground">{logs?'View Chat':'View Logs'}</button><button onClick={()=>void load()}>Refresh</button>{hasOlder&&<button onClick={()=>void loadOlder()} className="text-sm text-secondary-foreground">Load older messages</button>}{instance?.holdDeliveryUntilReply&&<span className="text-xs text-secondary-foreground">Single tick until reply ON</span>}</div>
    <ChatTools requestAction={requestedTool} instanceId={instanceId} chatId={active?.destinationJid} onRefresh={()=>void load()}/>
    {contactInfo&&<section style={{maxHeight:250,overflow:'auto',padding:16,border:'1px solid var(--ui-line)',borderRadius:16}}><button onClick={()=>setContactInfo(null)} aria-label="Close contact details">×</button><h2>Contact details</h2><pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(contactInfo,null,2)}</pre></section>}
    {error&&<div role="alert" className="text-sm text-foreground flex justify-between">{error}<button onClick={()=>setError('')} aria-label="Dismiss error">×</button></div>}
    {logs?<ChatLogs rows={rows}/>:<div id="wa-integrated" className="__fb-light-mode flex flex-1 min-h-0 rounded-lg border border-border">
      <WANavRail activeTab="CHATS" setActiveTab={tab=>{if(tab!=='CHATS')window.location.href=tab==='SETTINGS'||tab==='PROFILE'?'/instances':tab==='MEDIA'?'/media':tab==='AI'?'/crm':'/platform'}} unreadCount={0} userName={instance?.pushName||instance?.name||''} userPhone={instance?.phoneNumber||''} onOpenSettings={()=>window.location.assign('/instances')} onOpenProfile={()=>window.location.assign('/instances')} onOpenCalls={()=>setError('Calling is not supported by this API.')}/>
      <div className="h-full flex flex-col shrink-0 w-[30%] min-w-[270px] bg-white" onContextMenu={e=>{const row=(e.target as HTMLElement).closest('[data-contact-id]');if(row){e.preventDefault();setMenu({x:e.clientX,y:e.clientY,jid:row.getAttribute('data-contact-id')!})}}}>
        <WAChatsSidebar labels={labels.map(l=>({...l,chatId:normalize(contactPhones[normalize(l.chatId)]||l.chatId)}))} contacts={contacts} activeContactId={activeId} onSelectContact={selectContact} onAvatarError={handleAvatarError} onAction={name=>{if(name==='Settings')window.location.assign('/instances');else if(name==='New list')void action(name);else if(name==='New group')setRequestedTool({kind:'group',sequence:Date.now()});else setError(name+' is not available in this view.')}} onNewChat={()=>{const phone=window.prompt('Recipient phone number with country code');if(phone){const jid=normalize(phone);setChats(prev=>[{chatJid:jid},...prev]);selectContact(jid)}}}/>
      </div>
      <div className="flex-1 flex flex-col h-full min-h-0 min-w-0 bg-[#efeae2]">
        {active?<><WAChatWindow onMessageAction={(name,msg)=>void messageAction(name,msg)} contact={active} onAvatarError={handleAvatarError} onButtonClick={name=>void action(name)} onVoiceCall={()=>setError('Calling is not supported by this API.')} onVideoCall={()=>setError('Calling is not supported by this API.')} onOpenMenu={pos=>setMenu({...pos,jid:active.destinationJid})} onSendMediaMessage={sendMedia} pendingDroppedFiles={files} onClearPendingDroppedFiles={()=>setFiles(null)}/><WAComposer onSendMessage={sendText} onSendMedia={(type,items)=>void sendSpecial(type,items)} disabled={busy||instance?.status!=='CONNECTED'} onUnsupported={setError}/></>:<div className="flex-1 flex items-center justify-center text-[#667781]">Select a chat to start messaging</div>}
      </div>
      {menu&&<WAChatContextMenu isOpen position={menu} onClose={()=>setMenu(null)} onAction={name=>void action(name,menu.jid)}/>}
    </div>}
  </div>;
}
