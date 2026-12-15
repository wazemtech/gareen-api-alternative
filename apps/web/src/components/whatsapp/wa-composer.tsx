'use client';

import React, { useState, useRef, useEffect } from 'react';
import { DroppedFile } from './wa-drag-drop';

interface WAComposerProps {
  onSendMessage: (text: string) => void | Promise<boolean>;
  onSendMedia?: (type: string, files?: DroppedFile[]) => void;
  disabled?: boolean;
  onUnsupported?: (message: string) => void;
}

export function WAComposer({ onSendMessage, onSendMedia, onUnsupported, disabled = false }: WAComposerProps) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream); recorderRef.current = recorder; chunksRef.current = [];
      recorder.ondataavailable = event => { if(event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        const file = new File([blob], 'voice-note.webm', { type: recorder.mimeType });
        stream.getTracks().forEach(track => track.stop());
        if (chunksRef.current.length) onSendMedia?.('VOICE', [{ file, previewUrl: URL.createObjectURL(blob), type: 'audio' }]);
      };
      recorder.start();setIsRecording(true);
    } catch { onUnsupported?.('Microphone access is required to record a voice message.'); }
  };
  useEffect(() => () => { const recorder=recorderRef.current;if(recorder&&recorder.state!=='inactive'){recorder.onstop=()=>recorder.stream.getTracks().forEach(t=>t.stop());recorder.stop();} }, []);
  const [text, setText] = useState('');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showEmojiBar, setShowEmojiBar] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recSecs, setRecSecs] = useState(0);

  const inputRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const stickerInputRef = useRef<HTMLInputElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const attachButtonRef = useRef<HTMLButtonElement>(null);
  const emojiButtonRef = useRef<HTMLButtonElement>(null);
  const emojiBarRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let t: NodeJS.Timeout;
    if (isRecording && !isPaused) {
      t = setInterval(() => setRecSecs((s) => s + 1), 1000);
    }
    return () => clearInterval(t);
  }, [isRecording, isPaused]);

  // Audio waveform animation on canvas
  useEffect(() => {
    if (!isRecording) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const barCount = 34;
    const bars = Array.from({ length: barCount }, () => 4);
    const audioContext = new AudioContext();
    const analyser = audioContext.createAnalyser();analyser.fftSize=256;
    const stream = recorderRef.current?.stream;
    if(stream) audioContext.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.frequencyBinCount);
    let timerId: NodeJS.Timeout;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barWidth = 3;
      const gap = 4;
      const centerY = canvas.height / 2;

      if (!isPaused) {
        bars.shift();
        analyser.getByteTimeDomainData(samples);
        const level=Math.max(...Array.from(samples, value=>Math.abs(value-128)));
        bars.push(Math.max(4,Math.min(26,level)));
      }

      ctx.fillStyle = '#8696a0';
      bars.forEach((height, i) => {
        const x = i * (barWidth + gap) + 3;
        const y = centerY - height / 2;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(x, y, barWidth, height, 1.5);
        } else {
          ctx.rect(x, y, barWidth, height);
        }
        ctx.fill();
      });
    };

    draw();
    if (!isPaused) {
      timerId = setInterval(draw, 100);
    }

    return () => {
      clearInterval(timerId);
      void audioContext.close();
    };
  }, [isRecording, isPaused]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Click outside attach menu or emoji bar to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const isAttachBtn =
        attachButtonRef.current?.contains(target as Node) ||
        target?.closest?.('[data-attach-btn="true"]');
      const isEmojiBtn =
        emojiButtonRef.current?.contains(target as Node) ||
        target?.closest?.('[data-emoji-btn="true"]');

      if (
        attachMenuRef.current &&
        !attachMenuRef.current.contains(target as Node) &&
        !isAttachBtn
      ) {
        setShowAttachMenu(false);
      }
      if (
        emojiBarRef.current &&
        !emojiBarRef.current.contains(target as Node) &&
        !isEmojiBtn
      ) {
        setShowEmojiBar(false);
      }
    };
    if (showAttachMenu || showEmojiBar) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showAttachMenu, showEmojiBar]);

  const handleSend = async () => {
    const val = inputRef.current?.innerText?.trim() || '';
    if (!val || disabled) return;
    const sent = await onSendMessage(val);
    if (sent === false) return;
    if (inputRef.current) {
      inputRef.current.innerText = '';
    }
    setText('');
    setShowEmojiBar(false);
    setShowAttachMenu(false);
    inputRef.current?.focus();
  };

  const handleInput = () => {
    setText(inputRef.current?.innerText || '');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const insertEmoji = (emoji: string) => {
    if (inputRef.current) {
      inputRef.current.focus();
      document.execCommand('insertText', false, emoji);
      setText(inputRef.current.innerText);
    }
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    category: 'image' | 'document' | 'audio'
  ) => {
    const rawFiles = Array.from(e.target.files || []);
    if (rawFiles.length === 0) return;

    const dropped: DroppedFile[] = await Promise.all(
      rawFiles.map((file) =>
        new Promise<DroppedFile>((resolve) => {
          const type =
            file.type.startsWith('image/')
              ? 'image'
              : file.type.startsWith('video/')
              ? 'video'
              : file.type.startsWith('audio/')
              ? 'audio'
              : 'document';
          if (type === 'image' || type === 'video') {
            const reader = new FileReader();
            reader.onload = () => resolve({ file, previewUrl: reader.result as string, type });
            reader.readAsDataURL(file);
          } else {
            resolve({ file, previewUrl: null, type });
          }
        })
      )
    );

    setShowAttachMenu(false);
    if (onSendMedia) {
      onSendMedia(category.toUpperCase(), dropped);
    }
    e.target.value = '';
  };

  const hasText = text.trim().length > 0;

  return (
    <div
      className="shrink-0 relative select-none w-full"
      style={{
        backgroundColor: '#efeae2',
        padding: '6px 16px 12px 16px',
      }}
    >
      {/* Hidden file inputs */}
      <input
        type="file"
        ref={imageInputRef}
        accept="image/*,video/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => handleFileInputChange(e, 'image')}
      />
      <input
        type="file"
        ref={docInputRef}
        accept="*/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => handleFileInputChange(e, 'document')}
      />
      <input ref={stickerInputRef} type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)onSendMedia?.('STICKER',[{file,previewUrl:null,type:'image'}]);}}/>
      <input
        type="file"
        ref={audioInputRef}
        accept="audio/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => handleFileInputChange(e, 'audio')}
      />

      {/* ── WhatsApp Web Exact Attachment Dropdown Menu ── */}
      {showAttachMenu && (
        <div
          ref={attachMenuRef}
          className="x1qjc9v5 x9f619 x78zum5 xdt5ytf x129bwdz x1trrmfo xt7fyls x1tiyuxx x1nbhmlj x181vq82 x1uc92m x1280gxy x6nvzda x4i4b9w xhl9efl xj65ea0 x1ekq09l xlmuga0 x54tcbp xlzwp1d x13fuv20 x18b5jzi x1q0q8m5 x1t7ytsu x178xt8z x1lun4ml xso031l xpilrb4 xvktan5 x4afe7t xuqacwm x10e4vud xf68679 xf6vlc6 xet5ma0"
          style={{
            position: 'absolute',
            bottom: 60,
            left: 16,
            maxWidth: 260,
            width: 260,
            transformOrigin: 'center bottom',
            backgroundColor: '#ffffff',
            borderRadius: 14,
            boxShadow: '0 4px 24px rgba(11, 20, 26, 0.18)',
            border: '1px solid #e9edef',
            padding: '8px 0',
            zIndex: 100,
            animation: 'waAttachMenuIn .15s cubic-bezier(0.1, 0.9, 0.2, 1)',
          }}
        >
          <div
            className="xb57i2i x1q594ok x5lxg6s x1ja2u2z x1pq812k x1rohswg xfk6m8 x1yqm8si xjx87ck xx8ngbg xwo3gff x1n2onr6 x1oyok0e x1qjc9v5 x9f619 x78zum5 xdt5ytf x6ikm8r x1odjw0f x1e4zzel"
            style={{ maxHeight: '955.843px' }}
          >
            <div className="x78zum5 xdt5ytf x1iyjqo2 x1n2onr6" style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
              {/* 1. Document */}
              <button
                aria-label="Document"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={0}
                onClick={() => docInputRef.current?.click()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#7f66ff' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>ic-description-filled</title>
                        <path fill="currentColor" d="M9 18h6c.28 0 .52-.1.71-.29.2-.19.29-.43.29-.71 0-.28-.1-.52-.29-.71A.97.97 0 0 0 15 16H9c-.28 0-.52.1-.71.29A.94.94 0 0 0 8 17c0 .28.1.52.29.71.19.2.43.29.71.29Zm0-4h6c.28 0 .52-.1.71-.29.2-.19.29-.43.29-.71 0-.28-.1-.52-.29-.71A.97.97 0 0 0 15 12H9c-.28 0-.52.1-.71.29A.94.94 0 0 0 8 13c0 .28.1.52.29.71.19.2.43.29.71.29Zm-3 8c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V4c0-.55.2-1.02.59-1.41C4.98 2.19 5.45 2 6 2h7.18a1.97 1.97 0 0 1 1.4.58l4.85 4.84a1.94 1.94 0 0 1 .57 1.4V20c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H6Zm7-14c0 .28.1.52.29.71.19.2.43.29.71.29h4l-5-5v4Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Document
                    </span>
                  </div>
                </div>
              </button>

              {/* 2. Photos & videos */}
              <button
                aria-label="Photos & videos"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => imageInputRef.current?.click()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#007bfc' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>ic-filter-filled</title>
                        <path fill="currentColor" d="M13.25 12.5 12.1 11a.48.48 0 0 0-.4-.2c-.17 0-.3.07-.4.2l-1.68 2.2a.47.47 0 0 0-.06.53c.1.18.25.27.46.27h7.96c.21 0 .37-.1.46-.28.09-.18.07-.35-.07-.52l-2.42-3.17a.48.48 0 0 0-.4-.2c-.17 0-.3.06-.4.2l-1.9 2.47ZM8 18c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V4c0-.55.2-1.02.59-1.41C6.98 2.19 7.45 2 8 2h12c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v12c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H8Zm-4 4c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V7c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71v13h13c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 17 22H4Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Photos & videos
                    </span>
                  </div>
                </div>
              </button>

              {/* 3. Camera */}
              <button
                aria-label="Camera"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => imageInputRef.current?.click()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#d3396d' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>ic-photo-camera-filled</title>
                        <path fill="currentColor" d="M12 17.5c1.25 0 2.31-.44 3.19-1.31A4.34 4.34 0 0 0 16.5 13c0-1.25-.44-2.31-1.31-3.19A4.34 4.34 0 0 0 12 8.5c-1.25 0-2.31.44-3.19 1.31A4.34 4.34 0 0 0 7.5 13c0 1.25.44 2.31 1.31 3.19A4.34 4.34 0 0 0 12 17.5Zm0-2c-.7 0-1.3-.24-1.78-.72A2.41 2.41 0 0 1 9.5 13c0-.7.24-1.3.72-1.78A2.41 2.41 0 0 1 12 10.5a2.44 2.44 0 0 1 2.5 2.5 2.44 2.44 0 0 1-2.5 2.5ZM4 21c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V7c0-.55.2-1.02.59-1.41C2.98 5.19 3.45 5 4 5h3.15L8.4 3.65A2 2 0 0 1 9.87 3h4.26a2 2 0 0 1 1.47.65L16.85 5H20c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v12c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H4Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Camera
                    </span>
                  </div>
                </div>
              </button>

              {/* 4. Audio */}
              <button
                aria-label="Audio"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => audioInputRef.current?.click()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#e85c41' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>ic-headphones-filled</title>
                        <path fill="currentColor" d="M7 21H5c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41v-7c0-1.25.24-2.42.71-3.51A9.15 9.15 0 0 1 8.5 3.7 8.7 8.7 0 0 1 12 3a8.7 8.7 0 0 1 3.51.71A9.15 9.15 0 0 1 20.3 8.5 8.7 8.7 0 0 1 21 12v7c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59h-2c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41v-4c0-.55.2-1.02.59-1.41.39-.4.86-.59 1.41-.59h2v-1c0-1.95-.68-3.6-2.04-4.96A6.75 6.75 0 0 0 12 5c-1.95 0-3.6.68-4.96 2.04A6.75 6.75 0 0 0 5 12v1h2c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v4c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Audio
                    </span>
                  </div>
                </div>
              </button>

              {/* 5. Contact */}
              <button
                aria-label="Contact"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => {
                  setShowAttachMenu(false);
                  onSendMedia?.('CONTACT');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#009de2' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>ic-person-filled</title>
                        <path fill="currentColor" d="M12 12c-1.1 0-2.04-.4-2.82-1.18A3.85 3.85 0 0 1 8 8c0-1.1.4-2.04 1.18-2.83A3.85 3.85 0 0 1 12 4c1.1 0 2.04.4 2.82 1.17A3.85 3.85 0 0 1 16 8c0 1.1-.4 2.04-1.18 2.82A3.85 3.85 0 0 1 12 12Zm-6 8c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41v-.8c0-.57.15-1.09.44-1.56a2.9 2.9 0 0 1 1.16-1.09 13.76 13.76 0 0 1 9.65-1.16c1.07.26 2.12.64 3.15 1.16.48.25.87.61 1.16 1.09.3.47.44 1 .44 1.56v.8c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H6Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Contact
                    </span>
                  </div>
                </div>
              </button>

              {/* 6. Poll */}
              <button
                aria-label="Poll"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => {
                  setShowAttachMenu(false);
                  onSendMedia?.('POLL');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#ffbc38' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>wds-ic-poll</title>
                        <path fill="currentColor" d="M4 18c0-.55.2-1.02.59-1.41.39-.4.86-.59 1.41-.59h3c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41 0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H6c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41Zm0-6c0-.55.2-1.02.59-1.41.39-.4.86-.59 1.41-.59h12c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41 0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H6c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41Zm0-6c0-.55.2-1.02.59-1.41C4.98 4.19 5.45 4 6 4h7c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41 0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H6c-.55 0-1.02-.2-1.41-.59C4.19 7.02 4 6.55 4 6Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Poll
                    </span>
                  </div>
                </div>
              </button>

              {/* 7. Event */}
              <button
                aria-label="Location"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => {
                  setShowAttachMenu(false);
                  onSendMedia?.('LOCATION');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#a855f7' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>ic-calendar-month-filled</title>
                        <path fill="currentColor" d="M5 22c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V6c0-.55.2-1.02.59-1.41C3.98 4.19 4.45 4 5 4h1V3c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71v1h8V3c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71v1h1c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v14c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H5Zm0-2h14V10H5v10Zm7-6a.97.97 0 0 1-.71-.29A.97.97 0 0 1 11 13c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 12 14Zm-4 0a.97.97 0 0 1-.71-.29A.97.97 0 0 1 7 13c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 8 14Zm8 0a.97.97 0 0 1-.71-.29A.97.97 0 0 1 15 13c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 16 14Zm-4 4a.97.97 0 0 1-.71-.29A.97.97 0 0 1 11 17c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 12 18Zm-4 0a.97.97 0 0 1-.71-.29A.97.97 0 0 1 7 17c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 8 18Zm8 0a.97.97 0 0 1-.71-.29A.97.97 0 0 1 15 17c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 16 18Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Location
                    </span>
                  </div>
                </div>
              </button>

              {/* 8. New sticker */}
              <button
                aria-label="New sticker"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => stickerInputRef.current?.click()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#02a698' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>wds-ic-sticker-plus-create-filled</title>
                        <path fill="currentColor" fillRule="evenodd" d="M9.27 2A7.27 7.27 0 0 0 2 9.27v5.46A7.27 7.27 0 0 0 9.27 22h3.96c.73 0 1.31-.6 1.3-1.33L14.5 20v-.34c0-2.84 2.3-5.14 5.15-5.14h1.2c.59 0 1.07-.44 1.14-1.01V9.27A7.27 7.27 0 0 0 14.73 2H9.27ZM11 16v-3H8a.97.97 0 0 1-.71-.29A.97.97 0 0 1 7 12c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h3V8c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29.28 0 .52.1.71.29.2.19.29.43.29.71v3h3c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 16 13h-3v3c0 .28-.1.52-.29.71A.94.94 0 0 1 12 17a.97.97 0 0 1-.71-.29A.97.97 0 0 1 11 16Z" clipRule="evenodd" />
                        <path fill="currentColor" d="M18.98 19.86c-.8.87-1.82 1.5-2.92 1.84.11-.33.18-.69.17-1.06l-.02-.66v-.32c0-1.9 1.55-3.44 3.45-3.44h1.2a3 3 0 0 0 .74-.1 7.27 7.27 0 0 1-1.54 2.58l-1.08 1.16Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      New sticker
                    </span>
                  </div>
                </div>
              </button>

              {/* ── Divider ── */}
              <div
                className="xx42vgk x13fuv20 x178xt8z xav9cv8 x4tpdpg x150mmf0 xqf2s3x"
                style={{ height: 1, backgroundColor: '#e9edef', margin: '4px 0', width: '100%' }}
              />

              {/* 9. Catalogue */}
              <button
                aria-label="Catalogue"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => {
                  setShowAttachMenu(false);
                  onSendMedia?.('CATALOGUE');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#00a884' }}>
                    <span data-testid="storefront-filled" aria-hidden="true" data-icon="storefront-filled">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="none">
                        <title>storefront-filled</title>
                        <path fill="currentColor" d="M4 3h16c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 20 5H4a.97.97 0 0 1-.71-.29A.97.97 0 0 1 3 4c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29Zm0 18a.97.97 0 0 1-.71-.29A.97.97 0 0 1 3 20v-6h-.17a.96.96 0 0 1-.78-.36.94.94 0 0 1-.2-.84l1-6a.99.99 0 0 1 .35-.58c.18-.14.4-.22.63-.22h16.35a.99.99 0 0 1 .98.8l.99 6c.07.32 0 .6-.2.84a.96.96 0 0 1-.77.36H21v6c0 .28-.1.52-.29.71A.94.94 0 0 1 20 21a.97.97 0 0 1-.71-.29A.97.97 0 0 1 19 20v-6h-4v6c0 .28-.1.52-.29.71A.94.94 0 0 1 14 21H4Zm1-2h8v-5H5v5Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Catalogue
                    </span>
                  </div>
                </div>
              </button>

              {/* 10. Quick replies */}
              <button
                aria-label="Quick replies"
                role="menuitem"
                type="button"
                className="html-button"
                tabIndex={-1}
                onClick={() => {
                  setShowAttachMenu(false);
                  onSendMedia?.('QUICK_REPLY');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '9px 16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f5f6f6')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                  <div style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0, color: '#f59e0b' }}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                        <title>ic-bolt-filled</title>
                        <path fill="currentColor" d="M9 15H5.9c-.4 0-.7-.18-.89-.54a.93.93 0 0 1 .06-1.03l7.48-10.75c.17-.24.38-.4.65-.5.27-.08.54-.08.83.02.28.1.49.28.62.53s.18.51.15.8L14 10h3.88c.43 0 .73.2.9.58.18.38.13.74-.16 1.07L10.4 21.5c-.18.22-.4.36-.68.43-.26.06-.52.04-.77-.08a1.3 1.3 0 0 1-.75-1.32L9 15Z" />
                      </svg>
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: 14, color: '#111b21', fontWeight: 400, lineHeight: '20px' }}>
                      Quick replies
                    </span>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Quick Emoji Bar ── */}
      {showEmojiBar && (
        <div
          ref={emojiBarRef}
          style={{
            position: 'absolute',
            bottom: 60,
            left: 56,
            background: '#ffffff',
            border: '1px solid #e9edef',
            borderRadius: 14,
            padding: '8px 14px',
            zIndex: 50,
            boxShadow: '0 4px 20px rgba(11, 20, 26, 0.16)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          {['❤️', '😂', '😊', '👍', '🔥', '🙏', '🥺', '🚀', '💯', '✨', '😜', '😎'].map((emoji) => (
            <button
              key={emoji}
              onClick={() => insertEmoji(emoji)}
              style={{
                fontSize: 22,
                padding: '3px 5px',
                borderRadius: 8,
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                transition: 'transform .1s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.25)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* ── Voice Recording Bar Mode — Exact WhatsApp Web UI ── */}
      {isRecording ? (
        <div
          style={{
            background: '#ffffff',
            borderRadius: 9999,
            boxShadow: '0 1px 2.5px rgba(11, 20, 26, 0.17)',
            display: 'flex',
            alignItems: 'center',
            minHeight: 46,
            maxHeight: '11.76em',
            padding: '3px 8px 3px 18px',
            position: 'relative',
            width: '100%',
          }}
        >
          {/* Left spacer to push recording controls to the right like WhatsApp Web */}
          <div style={{ flex: 1 }} />

          {/* Recording Controls Group — aligned right with ~540px span matching authentic WhatsApp */}
          <div
            className="x78zum5 x6s0dn4 xh8yej3 x19ygybj"
            style={{
              display: 'flex',
              alignItems: 'center',
              width: '100%',
              maxWidth: 540,
              gap: 0,
            }}
          >
            {/* 1. Cancel / Trash Button */}
            <div aria-label="Cancel" style={{ display: 'flex', alignItems: 'center' }}>
              <button
                data-tab="11"
                aria-label="Cancel"
                title="Cancel recording"
                type="button"
                className="html-button"
                onClick={() => {
                  if (recorderRef.current && recorderRef.current.state !== 'inactive') {
                    const recorder=recorderRef.current;
                    recorder.onstop=()=>recorder.stream.getTracks().forEach(track=>track.stop());
                    recorder.stop();
                  }
                  setIsRecording(false);setIsPaused(false);setRecSecs(0);
                }}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#54656f',
                  transition: 'color .15s, background .15s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#ea0038';
                  e.currentTarget.style.background = 'rgba(234, 0, 56, 0.08)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = '#54656f';
                  e.currentTarget.style.background = 'none';
                }}
              >
                <svg viewBox="0 0 24 24" height="24" width="24" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                  <title>ic-delete</title>
                  <path
                    fill="currentColor"
                    d="M7 21c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V6a.97.97 0 0 1-.71-.29A.97.97 0 0 1 4 5c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h4c0-.28.1-.52.29-.71.19-.2.43-.29.71-.29h4c.28 0 .52.1.71.29.2.19.29.43.29.71h4c.28 0 .52.1.71.29.2.19.29.43.29.71 0 .28-.1.52-.29.71A.94.94 0 0 1 19 6v13c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H7ZM17 6H7v13h10V6Zm-7 11c.28 0 .52-.1.71-.29.2-.19.29-.43.29-.71V9c0-.28-.1-.52-.29-.71A.97.97 0 0 0 10 8c-.28 0-.52.1-.71.29A.94.94 0 0 0 9 9v7c0 .28.1.52.29.71.19.2.43.29.71.29Zm4 0c.28 0 .52-.1.71-.29.2-.19.29-.43.29-.71V9c0-.28-.1-.52-.29-.71A.97.97 0 0 0 14 8c-.28 0-.52.1-.71.29A.94.94 0 0 0 13 9v7c0 .28.1.52.29.71.19.2.43.29.71.29Z"
                  />
                </svg>
              </button>
            </div>

            {/* 2. Red Pulsing Dot & Timer */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginLeft: 14,
              }}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  backgroundColor: '#ea0038',
                  display: 'inline-block',
                  animation: isPaused ? 'none' : 'waRecPulse 1.2s cubic-bezier(0,0,.2,1) infinite',
                }}
              />
              <div
                role="timer"
                style={{
                  fontSize: 15,
                  color: '#111b21',
                  fontWeight: 500,
                  minWidth: 36,
                  fontVariantNumeric: 'tabular-nums',
                  userSelect: 'none',
                }}
              >
                {formatTime(recSecs)}
              </div>
            </div>

            {/* Flexible spacer between Timer and Waveform — exactly like WhatsApp Web screenshot */}
            <div style={{ flex: 1, minWidth: 20 }} />

            {/* 3. Audio Waveform Canvas */}
            <div
              className="x78zum5 x1iyjqo2 xs83m0k x1r8uery x1sikpz7 x1sa5p1d x1wbi8v6"
              style={{ display: 'flex', alignItems: 'center', marginRight: 14 }}
            >
              <canvas
                ref={canvasRef}
                width={245}
                height={35}
                style={{ width: 196, height: 28, display: 'block' }}
              />
            </div>

            {/* 4. Pause / Resume Button */}
            <div aria-label={isPaused ? 'Resume recording' : 'Pause recording'} style={{ marginRight: 10 }}>
              <button
                data-tab="11"
                aria-label={isPaused ? 'Resume recording' : 'Pause recording'}
                title={isPaused ? 'Resume recording' : 'Pause recording'}
                type="button"
                className="html-button"
                onClick={() => { const r=recorderRef.current;if(r?.state==='recording')r.pause();else if(r?.state==='paused')r.resume();setIsPaused(p=>!p); }}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#ea0038',
                  transition: 'transform .1s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.1)')}
                onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
              >
                {isPaused ? (
                  <svg viewBox="0 0 24 24" height="24" width="24" fill="currentColor">
                    <title>ic-play-filled</title>
                    <path fill="currentColor" d="M8 5.14v14l11-7-11-7z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" height="24" width="24" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                    <title>ic-pause-filled</title>
                    <path
                      fill="currentColor"
                      d="M16 19c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V7c0-.55.2-1.02.59-1.41.39-.4.86-.59 1.41-.59.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v10c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59Zm-8 0c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V7c0-.55.2-1.02.59-1.41C6.98 5.19 7.45 5 8 5c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v10c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59Z"
                    />
                  </svg>
                )}
              </button>
            </div>

            {/* 5. Send Voice Note Button (Black circular button with white send icon) */}
            <div role="button" tabIndex={0} style={{ display: 'flex', alignItems: 'center' }}>
              <button
                data-tab="11"
                aria-label="Send"
                title="Send voice note"
                type="button"
                className="html-button"
                onClick={() => {
                  setIsRecording(false);setIsPaused(false);setRecSecs(0);
                  if(recorderRef.current?.state !== 'inactive') recorderRef.current?.stop();
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#111b21',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#ffffff',
                  boxShadow: '0 1px 3px rgba(11, 20, 26, 0.25)',
                  transition: 'background .15s, transform .1s',
                  flexShrink: 0,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#202c33';
                  e.currentTarget.style.transform = 'scale(1.04)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#111b21';
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                <svg viewBox="0 0 24 24" height="24" width="24" preserveAspectRatio="xMidYMid meet" fill="#ffffff">
                  <title>ic-send-filled</title>
                  <path
                    fill="#ffffff"
                    d="M4.4 19.43a.99.99 0 0 1-.95-.1.93.93 0 0 1-.45-.83V14l8-2-8-2V5.5c0-.37.15-.65.45-.84a1 1 0 0 1 .95-.09l15.4 6.5c.42.19.63.5.63.93 0 .43-.21.74-.63.93l-15.4 6.5Z"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ── WhatsApp Web Exact Unified Pill Capsule Bar ── */
        <div
          style={{
            background: '#ffffff',
            borderRadius: 9999,
            boxShadow: '0 1px 2.5px rgba(11, 20, 26, 0.17)',
            display: 'flex',
            alignItems: 'center',
            minHeight: 46,
            maxHeight: '11.76em',
            padding: '3px 10px 3px 8px',
            gap: 2,
            position: 'relative',
            width: '100%',
          }}
        >
          {/* Left: Attach Button (Paperclip) */}
          <button
            ref={attachButtonRef}
            data-tab="10"
            data-attach-btn="true"
            aria-label="Attach"
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => {
              setShowAttachMenu((p) => !p);
              setShowEmojiBar(false);
            }}
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: showAttachMenu ? '#00a884' : '#54656f',
              transition: 'color .15s, background .15s',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              if (!showAttachMenu) e.currentTarget.style.color = '#111b21';
            }}
            onMouseLeave={(e) => {
              if (!showAttachMenu) e.currentTarget.style.color = '#54656f';
            }}
          >
            {/* Paperclip SVG — WhatsApp Web */}
            <svg height="22" width="22" viewBox="0 0 24 24" fill="none" style={{ pointerEvents: 'none' }}>
              <path
                fill="currentColor"
                d="M18 15.75c0 1.73-.6 3.2-1.82 4.43A6.03 6.03 0 0 1 11.75 22a6 6 0 0 1-4.42-1.82 6.03 6.03 0 0 1-1.83-4.43V6.5c0-1.25.44-2.31 1.31-3.19A4.34 4.34 0 0 1 10 2c1.25 0 2.31.44 3.19 1.31A4.34 4.34 0 0 1 14.5 6.5v8.75c0 .77-.27 1.42-.8 1.95s-1.18.8-1.95.8-1.42-.27-1.95-.8a2.65 2.65 0 0 1-.8-1.95V7a1 1 0 0 1 2 0v8.25a.73.73 0 0 0 .75.75.73.73 0 0 0 .75-.75V6.5c-.02-.7-.26-1.3-.74-1.78A2.37 2.37 0 0 0 10 4c-.7 0-1.3.24-1.78.72A2.41 2.41 0 0 0 7.5 6.5v9.25a4 4 0 0 0 1.22 3.01A4.14 4.14 0 0 0 11.75 20c1.17 0 2.16-.41 2.97-1.24A4.3 4.3 0 0 0 16 15.75V7a1 1 0 1 1 2 0v8.75Z"
              />
            </svg>
          </button>

          {/* Second: Emoji / Sticker Button */}
          <button
            ref={emojiButtonRef}
            data-tab="10"
            data-emoji-btn="true"
            aria-label="Emojis, GIFs, Stickers"
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => {
              setShowEmojiBar((p) => !p);
              setShowAttachMenu(false);
            }}
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: showEmojiBar ? '#00a884' : '#54656f',
              transition: 'color .15s',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              if (!showEmojiBar) e.currentTarget.style.color = '#111b21';
            }}
            onMouseLeave={(e) => {
              if (!showEmojiBar) e.currentTarget.style.color = '#54656f';
            }}
          >
            {/* Sticker/smiley face SVG — WhatsApp Web */}
            <svg viewBox="0 0 24 24" height="22" width="22" preserveAspectRatio="xMidYMid meet" fill="currentColor" style={{ pointerEvents: 'none' }}>
              <path d="M8.5 10.25a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm8.5-1.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z" />
              <path
                fillRule="evenodd"
                d="M16.82 19.98A6.97 6.97 0 0 1 12 22H9.27A7.27 7.27 0 0 1 2 14.73V9.27A7.27 7.27 0 0 1 9.27 2h5.46A7.27 7.27 0 0 1 22 9.27v2.54c0 1.94-.77 3.8-2.15 5.17l-3.03 3ZM14.72 4H9.28A5.27 5.27 0 0 0 4 9.27v5.46A5.27 5.27 0 0 0 9.27 20h2.06a.9.9 0 0 0 .68-.88l-.02-2.26v-.11a5.5 5.5 0 0 1-4.65-2.6.6.6 0 0 1 .03-.6c.12-.2.3-.3.53-.3h5.7a4.8 4.8 0 0 1 3.22-1.23l2.26.01c.5 0 .9-.4.9-.9V9.07H20A5.27 5.27 0 0 0 14.73 4Zm-.71 15.11c0 .15-.01.3-.04.44a4.96 4.96 0 0 0 1.44-.99l3.03-3c.46-.46.83-.99 1.09-1.56-.15.02-.3.03-.46.03h-2.26A2.8 2.8 0 0 0 14 16.84l.02 2.26Z"
                clipRule="evenodd"
              />
            </svg>
          </button>

          {/* Center: Message input text area */}
          <div
            style={{
              flex: 1,
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              minWidth: 0,
              padding: '0 8px',
            }}
          >
            <div
              ref={inputRef}
              contentEditable={!disabled}
              suppressContentEditableWarning
              data-testid="conversation-compose-box-input"
              role="textbox"
              aria-label="Type a message"
              aria-placeholder="Type a message"
              spellCheck={false}
              tabIndex={10}
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              style={{
                width: '100%',
                minHeight: '22px',
                maxHeight: '120px',
                fontSize: 15,
                lineHeight: '20px',
                color: '#111b21',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                overflowY: 'auto',
                wordBreak: 'break-word',
                whiteSpace: 'pre-wrap',
                userSelect: 'text',
                cursor: 'text',
                padding: '4px 0',
              }}
            />
            {/* Placeholder */}
            {!hasText && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 8,
                  pointerEvents: 'none',
                  color: '#667781',
                  fontSize: 15,
                  userSelect: 'none',
                }}
              >
                Type a message
              </div>
            )}
          </div>

          {/* Right Action: Dot indicator + Mic (or Send Button) */}
          <div
            style={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {hasText ? (
              /* Send button */
              <button
                onClick={handleSend}
                disabled={disabled}
                aria-label="Send"
                type="button"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: '#00a884',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                  transition: 'background .15s, transform .1s',
                  boxShadow: '0 1px 3px rgba(0, 168, 132, 0.3)',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#06cf9c')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#00a884')}
              >
                <svg viewBox="0 0 24 24" height="20" width="20" fill="currentColor">
                  <path d="M1.101 21.757 23.8 12.028 1.101 2.3l.011 7.912 13.623 1.816-13.623 1.817-.011 7.912z" />
                </svg>
              </button>
            ) : (
              /* Green dot + Mic button inside the same pill */
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    backgroundColor: '#00a884',
                    marginRight: 6,
                    display: 'inline-block',
                    opacity: 0.9,
                  }}
                  title="Meta AI / Ready"
                />
                <button
                  onClick={() => !disabled && void startRecording()}
                  data-tab="11"
                  aria-label="Voice message"
                  type="button"
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#54656f',
                    transition: 'color .15s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = '#111b21')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = '#54656f')}
                >
                  <svg viewBox="0 0 24 24" height="22" width="22" preserveAspectRatio="xMidYMid meet" fill="currentColor">
                    <path d="M12 14a3 3 0 0 1-2.13-.87A3 3 0 0 1 9 11V5q0-1.25.87-2.12A3 3 0 0 1 12 2q1.25 0 2.12.88Q15 3.75 15 5v6q0 1.25-.88 2.13A3 3 0 0 1 12 14m-1 6v-2.07a6.8 6.8 0 0 1-3.94-1.95 7 7 0 0 1-1.99-3.95A.9.9 0 0 1 6 11q.42 0 .71.29.3.29.39.71a4.8 4.8 0 0 0 1.74 2.88A5 5 0 0 0 12 16q1.8 0 3.17-1.14A5 5 0 0 0 16.9 12q.1-.42.39-.71.29-.3.7-.29a.9.9 0 0 1 .93 1.03 7 7 0 0 1-5.92 5.9V20q0 .42-.29.71-.29.3-.71.29a1 1 0 0 1-.71-.29 1 1 0 0 1-.3-.71m1-8q.42 0 .71-.29.3-.29.29-.71V5q0-.42-.29-.71A1 1 0 0 0 12 4q-.42 0-.71.29-.3.29-.3.71v6q0 .42.3.71.29.3.7.29" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes waAttachMenuIn {
          from { opacity: 0; transform: scale(0.95) translateY(6px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes waRecPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.3); opacity: 0.6; }
        }
        [contenteditable]:empty:not(:focus) { color: transparent; }
        [contenteditable]:focus { outline: none; }
      `}</style>
    </div>
  );
}
