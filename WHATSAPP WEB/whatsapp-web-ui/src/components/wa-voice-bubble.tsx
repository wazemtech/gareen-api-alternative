'use client';

import React, { useState, useRef, useEffect } from 'react';
import { MessageItem, ContactItem } from '../data/mock-chats';

interface WAVoiceBubbleProps {
  msg: MessageItem;
  contact: ContactItem;
  isOut: boolean;
  renderStatus?: (status: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED') => React.ReactNode;
}

export function WAVoiceBubble({ msg, contact, isOut, renderStatus }: WAVoiceBubbleProps) {
  // Parse duration from msg.content e.g. "🎙️ Voice Note (7s)" or "0:07" or default to 7
  const durationMatch = msg.content.match(/\((\d+)s\)/);
  const totalSeconds = durationMatch ? parseInt(durationMatch[1], 10) : 7;

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackTime, setPlaybackTime] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const [imageError, setImageError] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Audio bar heights (realistic voice memo waveform)
  const barHeights = [
    5, 8, 14, 20, 12, 16, 22, 26, 18, 12, 22, 28, 20, 14, 18, 24,
    26, 18, 14, 20, 24, 16, 12, 18, 22, 14, 10, 16, 20, 14, 8, 5
  ];

  // Playback timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying) {
      timer = setInterval(() => {
        setPlaybackTime((prev) => {
          const next = prev + 0.05 * speed;
          if (next >= totalSeconds) {
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      }, 50);
    }
    return () => clearInterval(timer);
  }, [isPlaying, speed, totalSeconds]);

  // Draw waveform canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const barWidth = 3;
    const gap = 3.2;
    const centerY = canvas.height / 2;
    const progressRatio = totalSeconds > 0 ? playbackTime / totalSeconds : 0;
    const playedPx = progressRatio * canvas.width;

    barHeights.forEach((h, i) => {
      const x = i * (barWidth + gap) + 4;
      const y = centerY - h / 2;

      // Played bars turn voice cyan-blue (#34b7f1), remaining are voice gray (#8696a0)
      const isPlayed = x <= playedPx;
      ctx.fillStyle = isPlayed ? '#34b7f1' : '#8696a0';

      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, barWidth, h, 1.5);
      } else {
        ctx.rect(x, y, barWidth, h);
      }
      ctx.fill();
    });
  }, [playbackTime, totalSeconds]);

  const togglePlay = () => {
    setIsPlaying((p) => !p);
  };

  const handleSpeedClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1));
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setPlaybackTime(ratio * totalSeconds);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Scrubber dot position (width 192px)
  const scrubberLeft = totalSeconds > 0 ? (playbackTime / totalSeconds) * 192 : 0;

  // Determine avatar to show:
  // If isOut === true: MY profile (User who sent it)
  // If isOut === false: CONTACT profile (Person who sent it to me)
  const senderName = isOut ? 'You' : contact.displayName;
  const avatarSrc = isOut
    ? '/images/user_avatar.jpg'
    : (contact as any).avatarUrl || '/images/voice_contact.jpg';
  const avatarInitials = isOut ? 'WA' : contact.avatarInitials || 'SA';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        userSelect: 'none',
        padding: '2px 4px',
        width: 'fit-content',
      }}
    >
      {/* 1. Play / Pause Button */}
      <button
        aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
        type="button"
        onClick={togglePlay}
        style={{
          width: 36,
          height: 36,
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#54656f',
          padding: 0,
          flexShrink: 0,
          transition: 'color .15s, transform .1s',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = '#111b21')}
        onMouseLeave={(e) => (e.currentTarget.style.color = '#54656f')}
      >
        {isPlaying ? (
          /* ic-pause-filled */
          <svg
            viewBox="0 0 24 24"
            height="24"
            width="24"
            preserveAspectRatio="xMidYMid meet"
            fill="currentColor"
          >
            <title>ic-pause-filled</title>
            <path
              fill="currentColor"
              d="M16 19c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V7c0-.55.2-1.02.59-1.41.39-.4.86-.59 1.41-.59.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v10c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59Zm-8 0c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41V7c0-.55.2-1.02.59-1.41C6.98 5.19 7.45 5 8 5c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v10c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59Z"
            />
          </svg>
        ) : (
          /* ic-play-arrow-filled */
          <svg
            viewBox="0 0 24 24"
            height="24"
            width="24"
            preserveAspectRatio="xMidYMid meet"
            fill="currentColor"
          >
            <title>ic-play-arrow-filled</title>
            <path
              fill="currentColor"
              d="M9.53 18.02a.91.91 0 0 1-1.02.04.95.95 0 0 1-.51-.88V6.82c0-.4.17-.7.51-.88a.91.91 0 0 1 1.02.03l8.15 5.18c.3.2.45.48.45.85s-.15.65-.45.85l-8.15 5.17Z"
            />
          </svg>
        )}
      </button>

      {/* 2. Middle Column: Waveform Canvas on Top, Duration + Timestamp on Bottom */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 192,
          flexShrink: 0,
        }}
      >
        {/* Row 1: Interactive Waveform Canvas + Scrubber Dot */}
        <div
          role="slider"
          aria-label="Voice note progress slider"
          aria-valuenow={Math.round(playbackTime)}
          aria-valuemin={0}
          aria-valuemax={totalSeconds}
          tabIndex={0}
          onClick={handleWaveformClick}
          style={{
            position: 'relative',
            width: 192,
            height: 24,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {/* Canvas Waveform */}
          <canvas
            ref={canvasRef}
            width={240}
            height={30}
            style={{ width: 192, height: 24, display: 'block' }}
          />

          {/* Cyan-Blue Scrubber Progress Dot */}
          <div
            style={{
              position: 'absolute',
              left: Math.max(4, Math.min(188, scrubberLeft)),
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: 11,
              height: 11,
              borderRadius: '50%',
              backgroundColor: '#34b7f1',
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.25)',
              pointerEvents: 'none',
              transition: isPlaying ? 'none' : 'left .1s ease',
            }}
          />
        </div>

        {/* Row 2: Bottom Meta — Left: Duration, Right: Timestamp & Checkmarks */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: 192,
            marginTop: 4,
            fontSize: 11,
            lineHeight: '13px',
            color: '#667781',
          }}
        >
          {/* Left: Duration (e.g. 0:04 or 0:07) */}
          <span
            style={{
              fontVariantNumeric: 'tabular-nums',
              fontSize: 11,
              color: '#667781',
              fontWeight: 400,
            }}
          >
            {isPlaying ? formatTime(playbackTime) : formatTime(totalSeconds)}
          </span>

          {/* Right: Timestamp & Double Checkmarks (aligned with right edge of waveform) */}
          <div
            data-testid="msg-meta"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              fontSize: 11,
              color: '#667781',
              whiteSpace: 'nowrap',
            }}
          >
            <span>{msg.timestamp}</span>
            {isOut && renderStatus && renderStatus(msg.status)}
          </div>
        </div>
      </div>

      {/* 3. Right: Speed Toggle Button (appears during play) */}
      {(isPlaying || speed !== 1) && (
        <button
          type="button"
          onClick={handleSpeedClick}
          aria-label={`Change playback speed, currently ${speed}×`}
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: '#54656f',
            background: isOut ? 'rgba(0, 0, 0, 0.06)' : '#f0f2f5',
            border: 'none',
            borderRadius: 9999,
            padding: '2px 6px',
            cursor: 'pointer',
            flexShrink: 0,
            marginLeft: -2,
          }}
          title="Change playback speed"
        >
          {speed}×
        </button>
      )}

      {/* 4. Sender Profile Avatar (55px x 55px) + PTT Microphone Status Badge */}
      <div
        style={{
          position: 'relative',
          width: 55,
          height: 55,
          flexShrink: 0,
          marginLeft: 2,
        }}
        title={senderName}
      >
        <div
          style={{
            width: 55,
            height: 55,
            borderRadius: '50%',
            overflow: 'hidden',
            backgroundColor: isOut ? '#00a884' : '#594433',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 1px 2px rgba(11, 20, 26, 0.15)',
            position: 'relative',
          }}
        >
          {!imageError ? (
            <img
              alt={senderName}
              draggable={false}
              src={avatarSrc}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
              }}
              onError={() => setImageError(true)}
            />
          ) : (
            /* Fallback initials ONLY when image fails or is missing */
            <span
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: '#ffffff',
                userSelect: 'none',
              }}
            >
              {avatarInitials}
            </span>
          )}
        </div>

        {/* PTT Microphone Status Badge overlapping bottom-left of avatar */}
        <div
          style={{
            position: 'absolute',
            bottom: -2,
            left: -6,
            zIndex: 2,
            pointerEvents: 'none',
          }}
        >
          <span data-testid="ptt-status" aria-hidden="true" data-icon="ptt-status">
            <svg
              viewBox="0 0 19 26"
              height="26"
              width="19"
              preserveAspectRatio="xMidYMid meet"
            >
              <title>ptt-status</title>
              {/* White outline backdrop */}
              <path
                fill="#FFFFFF"
                d="M9.217,24.401c-1.158,0-2.1-0.941-2.1-2.1v-2.366c-2.646-0.848-4.652-3.146-5.061-5.958L2.004,13.62 l-0.003-0.081c-0.021-0.559,0.182-1.088,0.571-1.492c0.39-0.404,0.939-0.637,1.507-0.637h0.3c0.254,0,0.498,0.044,0.724,0.125v-6.27 C5.103,2.913,7.016,1,9.367,1c2.352,0,4.265,1.913,4.265,4.265v6.271c0.226-0.081,0.469-0.125,0.723-0.125h0.3 c0.564,0,1.112,0.233,1.501,0.64s0.597,0.963,0.571,1.526c0,0.005,0.001,0.124-0.08,0.6c-0.47,2.703-2.459,4.917-5.029,5.748v2.378 c0,1.158-0.942,2.1-2.1,2.1H9.217V24.401z"
              />
              {/* Cyan-Blue Microphone */}
              <path
                fill="#34b7f1"
                d="M9.367,15.668c1.527,0,2.765-1.238,2.765-2.765V5.265c0-1.527-1.238-2.765-2.765-2.765 S6.603,3.738,6.603,5.265v7.638C6.603,14.43,7.84,15.668,9.367,15.668z M14.655,12.91h-0.3c-0.33,0-0.614,0.269-0.631,0.598 c0,0,0,0-0.059,0.285c-0.41,1.997-2.182,3.505-4.298,3.505c-2.126,0-3.904-1.521-4.304-3.531C5.008,13.49,5.008,13.49,5.008,13.49 c-0.016-0.319-0.299-0.579-0.629-0.579h-0.3c-0.33,0-0.591,0.258-0.579,0.573c0,0,0,0,0.04,0.278 c0.378,2.599,2.464,4.643,5.076,4.978v3.562c0,0.33,0.27,0.6,0.6,0.6h0.3c0.33,0,0.6-0.27,0.6-0.6V18.73 c2.557-0.33,4.613-2.286,5.051-4.809c0.057-0.328,0.061-0.411,0.061-0.411C15.243,13.18,14.985,12.91,14.655,12.91z"
              />
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}
