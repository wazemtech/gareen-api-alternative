'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { ChevronDownIcon } from './wa-icons';
import { ContactItem, MessageItem } from '../data/whatsapp-types';
import { WADragDrop, DroppedFile } from './wa-drag-drop';
import { WAMediaPreview } from './wa-media-preview';
import { WAVoiceBubble } from './wa-voice-bubble';

interface WAChatWindowProps {
  contact: ContactItem;
  onMessageAction?: (action: string, message: MessageItem) => void;
  onButtonClick?: (buttonTitle: string) => void;
  onVoiceCall?: () => void;
  onVideoCall?: () => void;
  onOpenMenu?: (position: { x: number; y: number }) => void;
  onSendMediaMessage?: (media: {
    file?: File;
    type: 'IMAGE' | 'DOCUMENT' | 'VIDEO' | 'AUDIO';
    mediaUrl?: string;
    fileName?: string;
    fileSize?: string;
    caption?: string;
  }) => void;
  pendingDroppedFiles?: DroppedFile[] | null;
  onClearPendingDroppedFiles?: () => void;
  onAvatarError?: (id: string) => void;
}

function TickIcon({ status }: { status: string }) {
  if (['PENDING','QUEUED','PROCESSING'].includes(status)) return <span title={status}>◷</span>;
  if (status === 'FAILED') return <span title="Failed to send" style={{color:'#ea0038'}}>!</span>;
  if (status === 'READ') {
    return (
      <svg viewBox="0 0 24 24" width="16" preserveAspectRatio="xMidYMid meet" fill="#53bdeb">
        <path
          fill="#53bdeb"
          d="M14.73 6.01a1 1 0 0 1 1.41-.15l.01.01a1 1 0 0 1 .15 1.41L7.6 18.01a1 1 0 0 1-.73.37h-.05c-.26 0-.52-.11-.71-.3l-4.03-4.09a.99.99 0 0 1 0-1.41.99.99 0 0 1 1.41 0l3.25 3.29 7.99-9.86Zm5.71.12a1 1 0 0 1 1.41-.15h-.01a1 1 0 0 1 .15 1.41l-8.41 10.45a1 1 0 0 1-.73.37h-.05a1 1 0 0 1-.71-.3l-1.36-1.26a.55.55 0 0 1-.02-.81l.56-.68c.21-.2.53-.21.75-.03l.71.58 7.71-9.58Z"
        />
      </svg>
    );
  }
  if (status === 'DELIVERED') {
    return (
      <svg viewBox="0 0 24 24" width="16" preserveAspectRatio="xMidYMid meet" fill="#8696a0">
        <path
          fill="#8696a0"
          d="M14.73 6.01a1 1 0 0 1 1.41-.15l.01.01a1 1 0 0 1 .15 1.41L7.6 18.01a1 1 0 0 1-.73.37h-.05c-.26 0-.52-.11-.71-.3l-4.03-4.09a.99.99 0 0 1 0-1.41.99.99 0 0 1 1.41 0l3.25 3.29 7.99-9.86Zm5.71.12a1 1 0 0 1 1.41-.15h-.01a1 1 0 0 1 .15 1.41l-8.41 10.45a1 1 0 0 1-.73.37h-.05a1 1 0 0 1-.71-.3l-1.36-1.26a.55.55 0 0 1-.02-.81l.56-.68c.21-.2.53-.21.75-.03l.71.58 7.71-9.58Z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="16" preserveAspectRatio="xMidYMid meet" fill="#8696a0">
      <path fill="#8696a0" d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
    </svg>
  );
}

function MsgBubble({
  msg,
  contact,
  onButtonClick,
  isFirst,
  onMessageAction,
}: {
  msg: MessageItem;
  contact: ContactItem;
  onButtonClick?: (t: string) => void;
  isFirst: boolean;
  onMessageAction?: (action: string, message: MessageItem) => void;
}) {
  const isOut = msg.direction === 'OUTBOUND';
  const isClick = msg.content.startsWith('[BUTTON_CLICK]') || msg.content.startsWith('[LIST_SELECT]');
  const isVoice = msg.type === 'VOICE' || msg.type === 'AUDIO';
  const isImage = msg.type === 'IMAGE' || msg.type === 'STICKER';
  const isDoc = msg.type === 'DOCUMENT';

  const tailStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    width: 8,
    height: 13,
    display: 'block',
    zIndex: 1,
    color: isOut ? '#d9fdd3' : '#ffffff',
    ...(isOut ? { right: -8 } : { left: -8 }),
  };

  const bubbleStyle: React.CSSProperties = {
    position: 'relative',
    maxWidth: isVoice ? 'min(90%, 410px)' : 'min(85%, 520px)',
    minWidth: isVoice ? 'fit-content' : 80,
    width: isVoice ? 'fit-content' : undefined,
    borderRadius: '7.5px',
    backgroundColor: isOut ? '#d9fdd3' : '#ffffff',
    color: '#111b21',
    borderTopRightRadius: isOut && isFirst ? 0 : '7.5px',
    borderTopLeftRadius: !isOut && isFirst ? 0 : '7.5px',
    padding: isImage ? '3px 3px 6px 3px' : isVoice ? '6px 8px 6px 8px' : '6px 7px 8px 9px',
    boxShadow: '0 1px 0.5px rgba(11,20,26,.13)',
    wordWrap: 'break-word',
    overflowWrap: 'break-word',
    overflow: 'visible',
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isOut ? 'flex-end' : 'flex-start',
        marginBottom: 3,
        padding: '0 5%',
      }}
    >
      <div data-testid="msg-container" style={msg.type === 'STICKER' ? {...bubbleStyle,backgroundColor:'transparent',boxShadow:'none'} : bubbleStyle}>
        {isFirst && msg.type !== 'STICKER' && (
          <span style={tailStyle}>
            <svg viewBox="0 0 8 13" height="13" width="8" preserveAspectRatio="xMidYMid meet">
              {isOut ? (
                <path fill="currentColor" d="M5.188,0H0v11.193l6.467-8.625C7.526,1.156,6.958,0,5.188,0z" />
              ) : (
                <path fill="currentColor" d="M1.533,2.568L8,11.193V0L2.812,0C1.042,0,0.474,1.156,1.533,2.568z" />
              )}
            </svg>
          </span>
        )}

        <div style={{ position: 'relative' }}>
          {msg.reaction&&<span style={{display:'inline-block',background:'#fff',borderRadius:12,padding:'2px 6px'}}>{msg.reaction}</span>}
          {onMessageAction && msg.content!=='This message was deleted' && <details style={{float:'right',marginLeft:6}}><summary aria-label="Message actions" style={{cursor:'pointer'}}>⋮</summary><div style={{display:'flex',gap:8,flexWrap:'wrap',fontSize:12,padding:8,background:'#fff',color:'#000',borderRadius:10}}>{['React',...(isOut?[...(msg.type==='TEXT'?['Edit']:[]),'Delete']:[])].map(action=><button key={action} onClick={()=>onMessageAction(action,msg)}>{action}</button>)}</div></details>}
          {/* Image Message Rendering */}
          {msg.type === 'VIDEO' && msg.mediaUrl ? <video src={msg.mediaUrl} controls style={{maxWidth:340,maxHeight:340}}/> : isImage && msg.mediaUrl ? (
            <div style={{ position: 'relative' }}>
              <img
                src={msg.mediaUrl}
                alt={msg.fileName || 'Photo'}
                style={{
                  width: '100%',
                  maxWidth: 340,
                  maxHeight: 340,
                  borderRadius: 6,
                  objectFit: msg.type === 'STICKER' ? 'contain' : 'cover',
                  display: 'block',
                }}
              />
              {msg.caption && (
                <div
                  style={{
                    fontSize: 14.2,
                    lineHeight: '19px',
                    color: '#111b21',
                    padding: '6px 8px 2px 8px',
                    wordBreak: 'break-word',
                  }}
                >
                  {msg.caption}
                </div>
              )}
            </div>
          ) : isDoc ? (
            /* Document Message Rendering */
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                minWidth: 240,
                maxWidth: 340,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  background: isOut ? 'rgba(0,0,0,0.04)' : '#f0f2f5',
                  padding: '10px 12px',
                  borderRadius: 6,
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 46,
                    borderRadius: 4,
                    background: '#ea0038',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  DOC
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 500,
                      color: '#111b21',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {msg.fileName || msg.content}
                  </div>
                  <div style={{ fontSize: 12, color: '#667781', marginTop: 2 }}>
                    {msg.fileSize || '1.2 MB'} • Document
                  </div>
                </div>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    border: '1px solid #d1d7db',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#54656f',
                    cursor: 'pointer',
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" />
                  </svg>
                </div>
              </div>
              {msg.caption && (
                <div style={{ fontSize: 14, color: '#111b21', padding: '0 4px' }}>
                  {msg.caption}
                </div>
              )}
            </div>
          ) : isVoice ? (
            /* Voice Note Rendering — Exact WhatsApp Web UI with Sender Profile */
            <WAVoiceBubble
              msg={msg}
              contact={contact}
              isOut={isOut}
              renderStatus={(status) => <TickIcon status={status} />}
            />
          ) : isClick ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(17,27,33,.05)',
                border: '1px solid rgba(0,168,132,.3)',
                color: '#00a884',
                padding: '4px 10px',
                borderRadius: 6,
                marginBottom: 4,
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#00a884', display: 'inline-block' }} />
              {msg.content}
            </div>
          ) : (
            <div
              style={{
                fontSize: 14.2,
                lineHeight: '19px',
                wordWrap: 'break-word',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'break-word',
                userSelect: 'text',
              }}
            >
              <span>{msg.content}</span>
              <span
                aria-hidden="true"
                style={{
                  display: 'inline',
                  visibility: 'hidden',
                  userSelect: 'none',
                  fontSize: 11,
                  whiteSpace: 'nowrap',
                  marginLeft: 6,
                  verticalAlign: 'middle',
                }}
              >
                {isOut && <span style={{ display: 'inline-block', width: 18, height: 1 }} />}
                <span>{msg.timestamp}</span>
              </span>
            </div>
          )}

          {msg.buttons && msg.buttons.length > 0 && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(0,71,58,.1)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {msg.buttons.map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => onButtonClick && onButtonClick(btn.title)}
                  style={{
                    width: '100%',
                    background: '#ffffff',
                    border: '1px solid #d1d7db',
                    color: '#00a884',
                    fontWeight: 500,
                    padding: '7px 12px',
                    borderRadius: 6,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {btn.title}
                </button>
              ))}
            </div>
          )}

          {msg.listSections && msg.listSections.length > 0 && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(0,71,58,.1)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {msg.listSections.map((sec, idx) => (
                <div key={idx}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#667781', display: 'block', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>
                    {sec.title}
                  </span>
                  {sec.rows.map((row) => (
                    <div
                      key={row.id}
                      onClick={() => onButtonClick && onButtonClick(row.title)}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #d1d7db',
                        padding: '7px 10px',
                        borderRadius: 6,
                        fontSize: 13,
                        cursor: 'pointer',
                        marginBottom: 4,
                      }}
                    >
                      <div style={{ fontWeight: 600, color: '#00a884' }}>{row.title}</div>
                      {row.description && <div style={{ fontSize: 11, color: '#667781', marginTop: 2 }}>{row.description}</div>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Timestamp & Read Receipts (hidden for voice notes since WAVoiceBubble renders its own integrated bottom meta) */}
        {!isVoice && (
          <div style={{ float: 'right', marginLeft: 6, marginTop: isImage && !msg.caption ? -22 : -4, position: 'relative' }}>
            <div
              data-testid="msg-meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 11,
                color: isImage && !msg.caption ? 'rgba(255,255,255,0.9)' : '#667781',
                backgroundColor: isImage && !msg.caption ? 'rgba(0,0,0,0.3)' : 'transparent',
                padding: isImage && !msg.caption ? '1px 6px' : 0,
                borderRadius: isImage && !msg.caption ? 10 : 0,
                userSelect: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              <span>{msg.timestamp}</span>
              {isOut && (
                <span style={{ display: 'inline-flex', alignItems: 'center', marginLeft: 1 }}>
                  <TickIcon status={msg.status} />
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function WAChatWindow({
  contact,
  onButtonClick,
  onVoiceCall,
  onVideoCall,
  onOpenMenu,
  onSendMediaMessage,
  pendingDroppedFiles,
  onClearPendingDroppedFiles,
  onAvatarError,
  onMessageAction,
}: WAChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [droppedFiles, setDroppedFiles] = useState<DroppedFile[] | null>(null);

  // Sync external pending dropped files (e.g. from composer attach buttons)
  useEffect(() => {
    if (pendingDroppedFiles && pendingDroppedFiles.length > 0) {
      setDroppedFiles(pendingDroppedFiles);
    }
  }, [pendingDroppedFiles]);

  const handleFileDrop = useCallback((files: DroppedFile[]) => {
    setDroppedFiles(files);
  }, []);

  const handleMediaSend = useCallback(
    (caption: string, files: DroppedFile[]) => {
      setDroppedFiles(null);
      if (onClearPendingDroppedFiles) onClearPendingDroppedFiles();

      files.forEach((f) => {
        const isImg = f.type === 'image' || f.type === 'video';
        if (onSendMediaMessage) {
          onSendMediaMessage({
            file: f.file,
            type: f.type === 'video' ? 'VIDEO' : f.type === 'audio' ? 'AUDIO' : isImg ? 'IMAGE' : 'DOCUMENT',
            mediaUrl: f.previewUrl || undefined,
            fileName: f.file.name,
            fileSize: (f.file.size / 1024 > 1024
              ? (f.file.size / (1024 * 1024)).toFixed(1) + ' MB'
              : (f.file.size / 1024).toFixed(1) + ' KB'),
            caption: caption || undefined,
          });
        } else if (onButtonClick) {
          onButtonClick(`[${f.file.name}] ${caption}`);
        }
      });
    },
    [onButtonClick, onSendMediaMessage, onClearPendingDroppedFiles]
  );

  const handleMediaCancel = useCallback(() => {
    setDroppedFiles(null);
    if (onClearPendingDroppedFiles) onClearPendingDroppedFiles();
  }, [onClearPendingDroppedFiles]);

  const scrollToBottom = (b: ScrollBehavior = 'auto') => {
    if (scrollRef.current) scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: b });
    setShowScrollBtn(false);
  };

  useEffect(() => {
    scrollToBottom('auto');
    const t = setTimeout(() => scrollToBottom('auto'), 80);
    return () => clearTimeout(t);
  }, [contact.id, contact.messages.length]);

  const onScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 120);
  };

  const filteredMsgs = searchQuery.trim()
    ? contact.messages.filter((m) =>
        m.content.toLowerCase().includes(searchQuery.toLowerCase().trim())
      )
    : contact.messages;

  const msgs = filteredMsgs.map((msg, i) => {
    const prev = filteredMsgs[i - 1];
    return { msg, isFirst: !prev || prev.direction !== msg.direction || msg.type === 'CALL_NOTICE' };
  });

  return (
    <WADragDrop onFileDrop={handleFileDrop}>
      {/* Media preview modal — shown after file drop or file select */}
      {droppedFiles && (
        <WAMediaPreview
          files={droppedFiles}
          onSend={handleMediaSend}
          onCancel={handleMediaCancel}
        />
      )}

      {/* Main chat window surface */}
      <div className="flex-1 flex flex-col min-h-0 relative select-none min-w-0 overflow-hidden" style={{ background: '#efeae2' }}>
        {/* Chat Header — Exact WhatsApp Web Enhanced Layout */}
        <div
          className="h-[59px] min-h-[59px] max-h-[59px] px-4 flex items-center justify-between shrink-0 z-10"
          style={{ background: 'rgb(240, 242, 245)', borderBottom: '1px solid rgb(233, 237, 239)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '0 16px' }}
        >
          {/* Left: Contact Avatar & Display Name */}
          <div
            onClick={() => onButtonClick?.('Contact info')}
            className="flex items-center cursor-pointer min-w-0"
            style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1, height: '100%' }}
            title="Click for contact info"
          >
            <div className="relative shrink-0" style={{ width: 40, height: 40, flex: '0 0 40px' }}>
              <div
                style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                className={`bg-gradient-to-tr ${
                  contact.avatarColor || 'from-primary to-primary'
                } flex items-center justify-center text-foreground font-semibold text-sm relative`}
              >
                {contact.avatarUrl ? (
                  <img
                    src={contact.avatarUrl}
                    alt={contact.displayName}
                    className="w-full h-full object-cover block"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                      onAvatarError?.(contact.id);
                    }}
                  />
                ) : null}
                <span className={contact.avatarUrl ? 'sr-only' : ''}>
                  {contact.avatarInitials || 'WA'}
                </span>
              </div>
              {contact.isOnline && (
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#00a884] border-2 border-[#f0f2f5]" />
              )}
            </div>
            <div className="flex flex-col min-w-0" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0, gap: 2 }}>
              <span className="font-normal text-[16px] truncate" style={{ color: 'rgb(17, 27, 33)', fontSize: 16, lineHeight: '20px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {contact.displayName}
              </span>
              <span
                className="text-[13px] truncate"
                style={{ color: contact.isOnline ? 'rgb(0, 168, 132)' : 'rgb(102, 119, 129)', fontSize: 13, lineHeight: '17px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {contact.isOnline ? 'online' : 'click here for contact info'}
              </span>
            </div>
          </div>

          {/* Right: Action Buttons (Voice Call, Video Call, Divider, Search, Menu) */}
          <div className="flex items-center shrink-0 relative" style={{ color: 'rgb(84, 101, 111)', display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            {/* Voice Call Button */}
            <button
              disabled aria-disabled="true" onClick={onVoiceCall}
              title="Voice calling is unavailable on the linked-device API"
              aria-label="Voice call"
              type="button"
              className="h-10 w-10 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'none' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(11, 20, 26, 0.06)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
              >
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </button>

            {/* Video Call Button */}
            <button
              disabled aria-disabled="true" onClick={onVideoCall}
              title="Video calling is unavailable on the linked-device API"
              aria-label="Video call"
              type="button"
              className="h-10 w-10 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'none' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(11, 20, 26, 0.06)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
              >
                <polygon points="23 7 16 12 23 17 23 7" />
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
              </svg>
            </button>

            {/* Vertical Divider */}
            <div className="w-[1px] h-6 mx-1" style={{ background: 'rgb(233, 237, 239)' }} />

            {/* In-Chat Search Button */}
            <button
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) setSearchQuery('');
              }}
              title="Search in chat"
              aria-label="Search"
              type="button"
              className="h-10 w-10 rounded-full flex items-center justify-center transition-colors"
              style={{ background: showSearch ? 'rgba(11, 20, 26, 0.08)' : 'none' }}
              onMouseEnter={(e) => {
                if (!showSearch) e.currentTarget.style.background = 'rgba(11, 20, 26, 0.06)';
              }}
              onMouseLeave={(e) => {
                if (!showSearch) e.currentTarget.style.background = 'none';
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>

            {/* Menu 3-Dots Button */}
            <button
              onClick={(e) => {
                if (onOpenMenu) {
                  const r = e.currentTarget.getBoundingClientRect();
                  onOpenMenu({ x: r.right - 260, y: r.bottom + 4 });
                } else {
                  setShowMenu(!showMenu);
                }
              }}
              title="Menu"
              aria-label="Menu"
              type="button"
              className="h-10 w-10 rounded-full flex items-center justify-center transition-colors"
              style={{ background: showMenu ? 'rgba(11, 20, 26, 0.08)' : 'none' }}
              onMouseEnter={(e) => {
                if (!showMenu) e.currentTarget.style.background = 'rgba(11, 20, 26, 0.06)';
              }}
              onMouseLeave={(e) => {
                if (!showMenu) e.currentTarget.style.background = 'none';
              }}
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M12 7a2 2 0 100-4 2 2 0 000 4zm0 7a2 2 0 100-4 2 2 0 000 4zm0 7a2 2 0 100-4 2 2 0 000 4z" />
              </svg>
            </button>

            {/* Fallback popup menu if onOpenMenu not supplied */}
            {!onOpenMenu && showMenu && (
              <div
                className="absolute top-12 right-0 w-52 rounded-lg shadow-xl py-2 z-50"
                style={{ background: '#ffffff', border: '1px solid #e9edef' }}
              >
                {['Contact info', 'Select messages', 'Mute notifications', 'Clear chat', 'Delete chat'].map((item) => (
                  <button
                    key={item}
                    onClick={() => setShowMenu(false)}
                    className="w-full text-left px-4 py-2.5 text-sm transition-colors"
                    style={{ color: item === 'Delete chat' ? '#ea0038' : '#111b21', background: 'none' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f5f6f6')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Enhanced In-Chat Search Bar Drawer */}
        {showSearch && (
          <div
            className="h-[46px] px-4 flex items-center gap-2 shrink-0 z-10"
            style={{
              background: '#ffffff',
              borderBottom: '1px solid rgb(233, 237, 239)',
            }}
          >
            <div
              className="flex-1 flex items-center px-3 py-1.5 rounded-lg"
              style={{ background: '#f0f2f5' }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 text-[#54656f] mr-2 shrink-0"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages in this chat..."
                autoFocus
                className="w-full bg-transparent text-sm text-[#111b21] outline-none placeholder-[#8696a0]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-[#8696a0] hover:text-[#111b21] px-1"
                >
                  ✕
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSearch(false);
                setSearchQuery('');
              }}
              className="text-xs font-semibold px-2 py-1 text-[#54656f] hover:text-[#111b21] rounded"
            >
              Close
            </button>
          </div>
        )}

        {/* Message Stream with Authentic Cream Doodle Wallpaper */}
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="flex-1 overflow-y-auto wa-chat-wallpaper-light wa-scrollbar relative z-0"
          style={{ padding: '8px 0' }}
        >
          <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            {/* E2EE notice */}
            <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0 6px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'rgba(255,255,236,.92)',
                  border: 'none',
                  padding: '6px 14px',
                  borderRadius: 8,
                  fontSize: 12,
                  color: '#54656f',
                  maxWidth: 420,
                  textAlign: 'center',
                  boxShadow: '0 1px 1px rgba(11,20,26,.1)',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#54656f">
                  <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                </svg>
                <span style={{ lineHeight: '16px' }}>
                  Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.
                </span>
              </div>
            </div>

            {/* Date separator */}
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12, marginBottom: 4 }}>
              <span
                style={{
                  fontSize: 12,
                  color: '#54656f',
                  background: '#fff',
                  borderRadius: 6,
                  padding: '4px 10px',
                  fontWeight: 500,
                  userSelect: 'none',
                  boxShadow: '0 1px 1px rgba(11,20,26,.1)',
                }}
              >
                TODAY
              </span>
            </div>

            <div>
              {msgs.map(({ msg, isFirst }) => (
                <MsgBubble
                  key={msg.id}
                  msg={msg}
                  contact={contact}
                  onButtonClick={onButtonClick}
                  isFirst={isFirst}
                  onMessageAction={onMessageAction}
                />
              ))}
            </div>
            <div style={{ height: 8 }} />
          </div>
        </div>

        {showScrollBtn && (
          <button
            onClick={() => scrollToBottom('smooth')}
            className="absolute right-6 bottom-20 z-30 h-10 w-10 rounded-full shadow-xl flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
            style={{ background: '#ffffff', border: '1px solid #e9edef', color: '#54656f' }}
          >
            <ChevronDownIcon className="w-5 h-5" />
          </button>
        )}
      </div>
    </WADragDrop>
  );
}
