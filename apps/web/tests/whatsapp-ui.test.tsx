import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {WAChatsSidebar} from '../src/components/whatsapp/wa-chats-sidebar';
import {WAChatWindow} from '../src/components/whatsapp/wa-chat-window';
import ChatLogs from '../src/components/chat-logs';
import type {ContactItem} from '../src/components/data/whatsapp-types';
const contact:ContactItem={id:'test@lid',destinationJid:'test@lid',phone:'test@lid',displayName:'Database Contact',avatarColor:'',avatarInitials:'DC',lastMessage:'Actual stored text',lastMessageTime:'10:10',lastMessageStatus:'SENT',unreadCount:0,isOnline:false,messages:[]};

test('copied sidebar renders supplied contacts and excludes old hardcoded demo rows',()=>{
  const html=renderToStaticMarkup(<WAChatsSidebar contacts={[contact]} activeContactId={contact.id} onSelectContact={()=>{}}/>);
  assert.match(html,/Database Contact/);assert.match(html,/Actual stored text/);assert.doesNotMatch(html,/Sir Adnan|Graphic Designer|431/);
  assert.match(renderToStaticMarkup(<WAChatsSidebar contacts={[]} activeContactId="" onSelectContact={()=>{}}/>),/No conversations yet/);
});
test('chat renders real sticker media and pending state instead of fake delivered ticks',()=>{
  const html=renderToStaticMarkup(<WAChatWindow contact={{...contact,messages:[{id:'one',messageId:'real-id',toJid:contact.phone,direction:'OUTBOUND',type:'STICKER',status:'QUEUED',content:'',mediaUrl:'blob:sticker',timestamp:'10:10'}]}}/>);
  assert.match(html,/blob:sticker/);assert.match(html,/QUEUED/);
});
test('audio uses actual playback controls and logs retain stored failures',()=>{
  const html=renderToStaticMarkup(<WAChatWindow contact={{...contact,messages:[{id:'audio',messageId:'audio-id',toJid:contact.phone,direction:'INBOUND',type:'AUDIO',status:'DELIVERED',content:'Voice message',mediaUrl:'blob:audio',timestamp:'10:10'}]}}/>);
  assert.match(html,/<audio/);assert.match(html,/blob:audio/);
  const logs=renderToStaticMarkup(<ChatLogs rows={[{id:'failure',messageId:'failure-id',direction:'OUTBOUND',toJid:contact.phone,type:'TEXT',content:'stored message',status:'FAILED',errorMessage:'Actual backend error',createdAt:'2026-11-08T00:00:00Z'}]}/>);
  assert.match(logs,/Actual backend error/);assert.match(logs,/failure-id/);
});
