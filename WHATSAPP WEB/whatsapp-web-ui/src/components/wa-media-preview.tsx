'use client';

/**
 * WAMediaPreview — WhatsApp Web Media Preview Drawer / Modal
 * Displays preview of dropped/attached photos, videos, and documents with caption input and send button.
 */

import React, { useState, useCallback, useEffect } from 'react';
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
  const activeFile = files[activeIdx] || files[0];

  const handleSend = useCallback(() => {
    onSend(caption.trim(), files);
  }, [caption, files, onSend]);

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
        background: '#0c1317',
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
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {/* Close Button */}
        <button
          onClick={onCancel}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#aebac1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 40,
            height: 40,
            borderRadius: '50%',
            transition: 'background .15s, color .15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
            e.currentTarget.style.color = '#ffffff';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'none';
            e.currentTarget.style.color = '#aebac1';
          }}
          title="Close (Esc)"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        </button>

        {/* Title / Counter */}
        <div style={{ color: '#e9edef', fontSize: 16, fontWeight: 500, letterSpacing: -0.1 }}>
          {files.length === 1 ? activeFile.file.name : `${activeIdx + 1} of ${files.length}`}
        </div>

        {/* Action Tools (Crop, Rotate, Sticker, Text) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {activeFile.type === 'image' && (
            <>
              <button
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#aebac1',
                  cursor: 'pointer',
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Crop / Rotate"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17 15h2V7c0-1.1-.9-2-2-2H9v2h8v8zM7 17V1H5v4H1v2h4v10c0 1.1.9 2 2 2h10v4h2v-4h4v-2H7z" />
                </svg>
              </button>
              <button
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#aebac1',
                  cursor: 'pointer',
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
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
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              borderRadius: '50%',
              width: 44,
              height: 44,
              cursor: 'pointer',
              color: '#fff',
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
                background: '#202c33',
                borderRadius: 20,
                padding: '36px 48px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 16,
                minWidth: 280,
                boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              {/* Document icon badge */}
              <div
                style={{
                  position: 'relative',
                  width: 68,
                  height: 84,
                  background: '#2a3942',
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
              <div style={{ color: '#e9edef', fontSize: 16, fontWeight: 500, wordBreak: 'break-all', textAlign: 'center' }}>
                {activeFile.file.name}
              </div>
              <div style={{ color: '#8696a0', fontSize: 13 }}>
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
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              borderRadius: '50%',
              width: 44,
              height: 44,
              cursor: 'pointer',
              color: '#fff',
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
          {files.map((f, i) => (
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
                background: '#202c33',
                padding: 0,
                flexShrink: 0,
                transition: 'border-color .15s',
              }}
            >
              {f.previewUrl && f.type === 'image' ? (
                <img src={f.previewUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8696a0', fontSize: 11, fontWeight: 700 }}>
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
            background: '#2a3942',
            borderRadius: 9999,
            display: 'flex',
            alignItems: 'center',
            padding: '4px 16px',
            gap: 10,
            boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
          }}
        >
          {/* Emoji button */}
          <span style={{ color: '#8696a0', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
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
              color: '#e9edef',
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
