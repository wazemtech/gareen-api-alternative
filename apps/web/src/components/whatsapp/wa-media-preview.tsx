'use client';

/**
 * WAMediaPreview — WhatsApp Web Media Preview Drawer / Modal
 * Displays preview of dropped/attached photos, videos, and documents with caption input and send button.
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { DroppedFile } from './wa-drag-drop';

interface WAMediaPreviewProps {
  files: DroppedFile[];
  onSend: (caption: string, files: DroppedFile[]) => void;
  onCancel: () => void;
}

function getFileExtension(name: string): string {
  const parts = name.split('.');
  return parts.length > 1 ? parts.pop()?.toUpperCase() || 'FILE' : 'FILE';
}

function getExtBadgeColor(ext: string): { bg: string; text: string } {
  switch (ext) {
    case 'PDF':
      return { bg: '#ea0038', text: '#ffffff' };
    case 'DOC':
    case 'DOCX':
      return { bg: '#107c41', text: '#ffffff' };
    case 'XLS':
    case 'XLSX':
    case 'CSV':
      return { bg: '#107c41', text: '#ffffff' };
    case 'ZIP':
    case 'RAR':
    case '7Z':
    case 'TAR':
      return { bg: '#d97706', text: '#ffffff' };
    default:
      return { bg: '#54656f', text: '#ffffff' };
  }
}

export function WAMediaPreview({ files, onSend, onCancel }: WAMediaPreviewProps) {
  const [caption, setCaption] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [edited,setEdited]=useState<DroppedFile[]>(files);
  const [editError,setEditError]=useState('');
  const createdUrls=useRef(new Set<string>());
  useEffect(()=>{setEdited(files);setActiveIdx(0)},[files]);
  useEffect(()=>()=>{for(const url of createdUrls.current)URL.revokeObjectURL(url)},[]);
  const activeFile = edited[activeIdx] || edited[0];
  const edit=async(operation:'rotate'|'crop'|'text')=>{
    if(activeFile.type!=='image')return;setEditError('');
    let bitmap:ImageBitmap|undefined;
    try{
      bitmap=await createImageBitmap(activeFile.file);const image=bitmap;
      const canvas=document.createElement('canvas');let x=0,y=0,w=image.width,h=image.height;
      let caption='';
      if(operation==='crop'){
        const value=prompt('Crop rectangle in pixels: x,y,width,height',[(w-Math.min(w,h))/2,(h-Math.min(w,h))/2,Math.min(w,h),Math.min(w,h)].map(Math.round).join(','));if(value===null)return;
        const values=value.split(',').map(Number);if(values.length!==4||values.some(v=>!Number.isFinite(v))||values[0]<0||values[1]<0||values[2]<=0||values[3]<=0||values[0]+values[2]>w||values[1]+values[3]>h)throw new Error('Crop rectangle must fit inside the image.');[x,y,w,h]=values;
      }
      if(operation==='text'){const value=prompt('Text to add to the image');if(!value)return;caption=value;}
      canvas.width=operation==='rotate'?h:w;canvas.height=operation==='rotate'?w:h;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas is unavailable');
      if(operation==='rotate'){ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(Math.PI/2);ctx.drawImage(image,-w/2,-h/2)}else ctx.drawImage(image,x,y,w,h,0,0,w,h);
      if(caption){const size=Math.max(16,Math.round(canvas.width/18));ctx.font='600 '+size+'px sans-serif';ctx.textAlign='center';ctx.lineWidth=Math.max(2,size/12);ctx.strokeStyle='#fff';ctx.fillStyle='#000';ctx.strokeText(caption,canvas.width/2,canvas.height-size,canvas.width-24);ctx.fillText(caption,canvas.width/2,canvas.height-size,canvas.width-24)}
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Image export failed')),'image/png'));
      const file=new File([blob],activeFile.file.name.replace(/\.[^.]+$/, '')+'.png',{type:'image/png'}),previewUrl=URL.createObjectURL(file);createdUrls.current.add(previewUrl);setEdited(prev=>prev.map((item,i)=>i===activeIdx?{...item,file,previewUrl}:item));
    }catch(e:any){setEditError(e.message)}finally{bitmap?.close()}
  };

  const handleSend = useCallback(() => {
    onSend(caption.trim(), edited);
  }, [caption, edited, onSend]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
      if (e.key === 'Escape') onCancel();
    },
    [handleSend, onCancel]
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onCancel]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const ext = getFileExtension(activeFile.file.name);
  const extColors = getExtBadgeColor(ext);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'var(--ui-surface)',
        display: 'flex',
        flexDirection: 'column',
        animation: 'waFadeIn .15s ease',
        userSelect: 'none',
      }}
    >
      {/* ── Top Bar ── */}
      <div
        style={{
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          flexShrink: 0,
          borderBottom: '1px solid var(--ui-line)',
        }}
      >
        {/* Close Button */}
        <button
          onClick={onCancel}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--ui-muted)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 40,
            height: 40,
            borderRadius: '50%',
            transition: 'background .15s, color .15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--ui-line)';
            e.currentTarget.style.color = 'var(--ui-text)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'none';
            e.currentTarget.style.color = 'var(--ui-muted)';
          }}
          title="Close (Esc)"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        </button>

        {/* Title / Counter */}
        <div style={{ color: 'var(--ui-muted)', fontSize: 16, fontWeight: 500, letterSpacing: -0.1 }}>
          {editError ? editError : files.length === 1 ? activeFile.file.name : `${activeIdx + 1} of ${files.length}`}
        </div>

        {/* Action Tools (Crop, Rotate, Sticker, Text) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {activeFile.type === 'image' && <button onClick={()=>void edit('rotate')} style={{color:'var(--ui-text)',padding:8}} title="Rotate 90 degrees">↻</button>}
          {activeFile.type === 'image' && (
            <>
              <button
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--ui-muted)',
                  cursor: 'pointer',
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onClick={() => void edit('crop')}
                title="Crop image"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17 15h2V7c0-1.1-.9-2-2-2H9v2h8v8zM7 17V1H5v4H1v2h4v10c0 1.1.9 2 2 2h10v4h2v-4h4v-2H7z" />
                </svg>
              </button>
              <button
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--ui-muted)',
                  cursor: 'pointer',
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onClick={() => void edit('text')}
                title="Add Text"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M5 4v3h5.5v12h3V7H19V4z" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Main Preview Screen ── */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px 40px',
          minHeight: 0,
          position: 'relative',
        }}
      >
        {/* Prev file button */}
        {files.length > 1 && activeIdx > 0 && (
          <button
            onClick={() => setActiveIdx((i) => i - 1)}
            style={{
              position: 'absolute',
              left: 20,
              background: 'var(--ui-hover)',
              border: 'none',
              borderRadius: '50%',
              width: 44,
              height: 44,
              cursor: 'pointer',
              color: 'var(--ui-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
            </svg>
          </button>
        )}

        {/* Center media preview display */}
        <div
          style={{
            maxWidth: 640,
            maxHeight: '62vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {activeFile.type === 'image' && activeFile.previewUrl ? (
            <img
              src={activeFile.previewUrl}
              alt={activeFile.file.name}
              style={{
                maxWidth: '100%',
                maxHeight: '58vh',
                borderRadius: 12,
                objectFit: 'contain',
                boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
              }}
            />
          ) : activeFile.type === 'video' && activeFile.previewUrl ? (
            <video
              src={activeFile.previewUrl}
              controls
              style={{
                maxWidth: '100%',
                maxHeight: '58vh',
                borderRadius: 12,
                boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
              }}
            />
          ) : (
            /* Document card preview */
            <div
              style={{
                background: 'var(--ui-subtle)',
                borderRadius: 20,
                padding: '36px 48px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 16,
                minWidth: 280,
                boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                border: '1px solid var(--ui-line)',
              }}
            >
              {/* Document icon badge */}
              <div
                style={{
                  position: 'relative',
                  width: 68,
                  height: 84,
                  background: 'var(--ui-hover)',
                  borderRadius: '6px 16px 6px 6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                }}
              >
                <span
                  style={{
                    backgroundColor: extColors.bg,
                    color: extColors.text,
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 6px',
                    borderRadius: 4,
                    letterSpacing: 0.5,
                  }}
                >
                  {ext}
                </span>
              </div>
              <div style={{ color: 'var(--ui-muted)', fontSize: 16, fontWeight: 500, wordBreak: 'break-all', textAlign: 'center' }}>
                {activeFile.file.name}
              </div>
              <div style={{ color: 'var(--ui-muted)', fontSize: 13 }}>
                {formatBytes(activeFile.file.size)}
              </div>
            </div>
          )}
        </div>

        {/* Next file button */}
        {files.length > 1 && activeIdx < files.length - 1 && (
          <button
            onClick={() => setActiveIdx((i) => i + 1)}
            style={{
              position: 'absolute',
              right: 20,
              background: 'var(--ui-hover)',
              border: 'none',
              borderRadius: '50%',
              width: 44,
              height: 44,
              cursor: 'pointer',
              color: 'var(--ui-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
            </svg>
          </button>
        )}
      </div>

      {/* ── Multi-file Thumbnail Carousel ── */}
      {files.length > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 8,
            padding: '8px 24px',
            flexShrink: 0,
            overflowX: 'auto',
          }}
        >
          {edited.map((f, i) => (
            <button
              key={i}
              onClick={() => setActiveIdx(i)}
              style={{
                width: 54,
                height: 54,
                borderRadius: 8,
                overflow: 'hidden',
                border: i === activeIdx ? '2px solid #00a884' : '2px solid transparent',
                cursor: 'pointer',
                background: 'var(--ui-subtle)',
                padding: 0,
                flexShrink: 0,
                transition: 'border-color .15s',
              }}
            >
              {f.previewUrl && f.type === 'image' ? (
                <img src={f.previewUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ui-muted)', fontSize: 11, fontWeight: 700 }}>
                  {getFileExtension(f.file.name)}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* ── Floating Caption & Send Bar ── */}
      <div
        style={{
          padding: '12px 24px 20px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          flexShrink: 0,
        }}
      >
        {/* Caption Input Pill */}
        <div
          style={{
            maxWidth: 680,
            flex: 1,
            background: 'var(--ui-hover)',
            borderRadius: 9999,
            display: 'flex',
            alignItems: 'center',
            padding: '4px 16px',
            gap: 10,
            boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
          }}
        >
          {/* Emoji button */}
          <span style={{ color: 'var(--ui-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
            <svg viewBox="0 0 24 24" height="22" width="22" fill="currentColor">
              <path d="M8.5 10.25a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm8.5-1.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z" />
              <path
                fillRule="evenodd"
                d="M16.82 19.98A6.97 6.97 0 0 1 12 22H9.27A7.27 7.27 0 0 1 2 14.73V9.27A7.27 7.27 0 0 1 9.27 2h5.46A7.27 7.27 0 0 1 22 9.27v2.54c0 1.94-.77 3.8-2.15 5.17l-3.03 3ZM14.72 4H9.28A5.27 5.27 0 0 0 4 9.27v5.46A5.27 5.27 0 0 0 9.27 20h2.06a.9.9 0 0 0 .68-.88l-.02-2.26v-.11a5.5 5.5 0 0 1-4.65-2.6.6.6 0 0 1 .03-.6c.12-.2.3-.3.53-.3h5.7a4.8 4.8 0 0 1 3.22-1.23l2.26.01c.5 0 .9-.4.9-.9V9.07H20A5.27 5.27 0 0 0 14.73 4Zm-.71 15.11c0 .15-.01.3-.04.44a4.96 4.96 0 0 0 1.44-.99l3.03-3c.46-.46.83-.99 1.09-1.56-.15.02-.3.03-.46.03h-2.26A2.8 2.8 0 0 0 14 16.84l.02 2.26Z"
                clipRule="evenodd"
              />
            </svg>
          </span>

          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add a caption..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--ui-muted)',
              fontSize: 15,
              padding: '10px 0',
            }}
            autoFocus
          />
        </div>

        {/* WhatsApp Green Send Button */}
        <button
          onClick={handleSend}
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            background: '#00a884',
            border: 'none',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: '0 2px 8px rgba(0, 168, 132, 0.4)',
            transition: 'background .15s, transform .1s',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#06cf9c')}
          onMouseLeave={(e) => (e.currentTarget.style.background = '#00a884')}
          title="Send"
        >
          <svg viewBox="0 0 24 24" height="22" width="22" fill="currentColor">
            <path d="M1.101 21.757 23.8 12.028 1.101 2.3l.011 7.912 13.623 1.816-13.623 1.817-.011 7.912z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
