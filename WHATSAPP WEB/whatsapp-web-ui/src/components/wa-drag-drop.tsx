'use client';

/**
 * WADragDrop — Authentic WhatsApp Web Drag & Drop zone
 * Triggers full overlay with dashed drop zone, background tint, and smooth drop feedback.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';

export interface DroppedFile {
  file: File;
  previewUrl: string | null;
  type: 'image' | 'video' | 'document' | 'audio';
}

interface WADragDropProps {
  onFileDrop: (files: DroppedFile[]) => void;
  children: React.ReactNode;
  disabled?: boolean;
}

function classifyFile(file: File): DroppedFile['type'] {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  return 'document';
}

export function WADragDrop({ onFileDrop, children, disabled }: WADragDropProps) {
  const [isDragging, setIsDragging] = useState(false);
  const leaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const dragCounterRef = useRef(0);

  const clearLeaveTimer = useCallback(() => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  const onDragEnter = useCallback((e: React.DragEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current++;
    clearLeaveTimer();
    if (e.dataTransfer?.types?.includes('Files')) {
      setIsDragging(true);
    }
  }, [disabled, clearLeaveTimer]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    clearLeaveTimer();
    if (e.dataTransfer?.types?.includes('Files')) {
      setIsDragging(true);
    }
  }, [disabled, clearLeaveTimer]);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current--;
    clearLeaveTimer();
    leaveTimerRef.current = setTimeout(() => {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }, 250);
  }, [disabled, clearLeaveTimer]);

  const onDrop = useCallback(async (e: React.DragEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    clearLeaveTimer();
    dragCounterRef.current = 0;
    setIsDragging(false);

    const rawFiles = Array.from(e.dataTransfer?.files || []);
    if (rawFiles.length === 0) return;

    const dropped: DroppedFile[] = await Promise.all(
      rawFiles.map(file => new Promise<DroppedFile>(resolve => {
        const type = classifyFile(file);
        if (type === 'image' || type === 'video') {
          const reader = new FileReader();
          reader.onload = () => resolve({ file, previewUrl: reader.result as string, type });
          reader.readAsDataURL(file);
        } else {
          resolve({ file, previewUrl: null, type });
        }
      }))
    );

    onFileDrop(dropped);
  }, [disabled, clearLeaveTimer, onFileDrop]);

  useEffect(() => () => clearLeaveTimer(), [clearLeaveTimer]);

  return (
    <div
      style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {children}

      {/* ── WhatsApp Web Authentic Drop Overlay (Light & Cream Theme) ── */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 90,
          display: isDragging ? 'flex' : 'none',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          background: 'rgba(239, 234, 226, 0.90)',
          backdropFilter: 'blur(5px)',
          WebkitBackdropFilter: 'blur(5px)',
          transition: 'all 0.15s ease',
          pointerEvents: isDragging ? 'all' : 'none',
          animation: 'waDropFadeIn 0.15s ease-out',
        }}
      >
        {/* Rounded Drop Zone Card */}
        <div
          style={{
            background: '#ffffff',
            border: '2px dashed #00a884',
            borderRadius: 24,
            padding: '48px 64px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
            boxShadow: '0 12px 36px rgba(11, 20, 26, 0.14)',
            animation: 'waDropPulse 1.8s ease-in-out infinite',
            maxWidth: 420,
            textAlign: 'center',
          }}
        >
          {/* WhatsApp Brand Green Circle with Upload/Media Icon */}
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              backgroundColor: 'rgba(0, 168, 132, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#00a884',
            }}
          >
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
              <path
                d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <polyline points="14 2 14 8 20 8" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <line x1="12" y1="18" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <polyline points="9 15 12 12 15 15" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </div>

          <div>
            <div style={{ fontSize: 18, fontWeight: 600, color: '#111b21', letterSpacing: -0.2 }}>
              Drop file here
            </div>
            <div style={{ fontSize: 13.5, color: '#667781', marginTop: 6, lineHeight: '18px' }}>
              Add documents, photos or videos to send to this chat
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes waDropPulse {
          0%, 100% { transform: scale(1); border-color: #00a884; }
          50% { transform: scale(1.02); border-color: #06cf9c; }
        }
        @keyframes waDropFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
