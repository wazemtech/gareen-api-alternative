'use client';
import React from 'react';
import type { MessageItem, ContactItem } from '../data/whatsapp-types';

export function WAVoiceBubble({msg,renderStatus}:{msg:MessageItem;contact:ContactItem;isOut:boolean;renderStatus?:(status:MessageItem['status'])=>React.ReactNode}){
  return <div style={{minWidth:240,padding:5}}>
    {msg.mediaUrl?<audio src={msg.mediaUrl} controls preload="metadata" style={{maxWidth:'100%',width:300}}/>:<span>Voice message — audio unavailable</span>}
    <div style={{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:5,color:'#667781',fontSize:11}}>{msg.timestamp}{renderStatus?.(msg.status)}</div>
  </div>;
}
