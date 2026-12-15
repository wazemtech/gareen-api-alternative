'use client';

import React, { useState, useEffect } from 'react';

interface WAWebSplashScreenProps {
  isLoading: boolean;
  onFinish?: () => void;
}

export function WAWebSplashScreen({ isLoading, onFinish }: WAWebSplashScreenProps) {
  const [progress, setProgress] = useState(15);
  const [shouldRender, setShouldRender] = useState(true);
  const [fadeState, setFadeState] = useState<'visible' | 'fading' | 'hidden'>('visible');

  useEffect(() => {
    // Step-wise realistic startup progress bar animation
    const timer1 = setTimeout(() => setProgress(45), 250);
    const timer2 = setTimeout(() => setProgress(78), 650);
    const timer3 = setTimeout(() => setProgress(92), 950);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, []);

  useEffect(() => {
    if (!isLoading) {
      setProgress(100);
      const fadeTimer = setTimeout(() => {
        setFadeState('fading');
        const hideTimer = setTimeout(() => {
          setFadeState('hidden');
          setShouldRender(false);
          if (onFinish) onFinish();
        }, 400);
        return () => clearTimeout(hideTimer);
      }, 350);
      return () => clearTimeout(fadeTimer);
    }
  }, [isLoading, onFinish]);

  if (!shouldRender || fadeState === 'hidden') return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between py-12 transition-opacity duration-300 select-none ${
        fadeState === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ backgroundColor: 'var(--ui-surface)' }}
    >
      {/* Spacer */}
      <div className="h-10" />

      {/* Center content: Logo, Name & Progress Bar */}
      <div className="flex flex-col items-center justify-center space-y-6 max-w-sm w-full px-6">
        {/* Official WhatsApp SVG Logo from source */}
        <div className="text-[#00c298] animate-in zoom-in-95 duration-500">
          <svg
            width="64"
            height="64"
            viewBox="0 0 52 52"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="drop-shadow-lg"
          >
            <path
              d="M37.7 31.2c-.6-.4-3.8-2-4.4-2.1-.6-.2-1-.4-1.4.3l-2 2.5c-.4.4-.8.5-1.5.2-.6-.3-2.7-1-5.1-3.2-2-1.7-3.2-3.8-3.6-4.5-.4-.6 0-1 .3-1.3l1-1.1.6-1.1c.2-.4 0-.8 0-1.1l-2-4.8c-.6-1.3-1.1-1-1.5-1.1h-1.2c-.5 0-1.2.1-1.8.8-.5.6-2.2 2.2-2.2 5.3 0 3.2 2.3 6.3 2.6 6.7.3.4 4.6 7 11 9.7l3.7 1.4c1.5.5 3 .4 4 .2 1.3-.1 3.9-1.5 4.4-3 .5-1.5.5-2.8.4-3-.2-.4-.6-.5-1.3-.8M26 47.2c-3.9 0-7.6-1-11-3l-.7-.4-8.1 2L8.4 38l-.6-.8A21.4 21.4 0 0126 4.4a21.3 21.3 0 0121.4 21.4c0 11.8-9.6 21.4-21.4 21.4M44.2 7.6a25.8 25.8 0 00-40.6 31L0 52l13.7-3.6A25.8 25.8 0 0044.3 7.5"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Branding Title */}
        <h1
          className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground"
          style={{ fontFamily: 'Segoe UI, Helvetica Neue, Helvetica, Lucida Grande, Arial, Ubuntu, Cantarell, sans-serif' }}
        >
          WhatsApp
        </h1>

        {/* Progress Bar Container */}
        <div className="w-64 sm:w-80 h-1 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-[#00c298] transition-all duration-300 ease-out rounded-full shadow-[0_0_8px_rgba(0,194,152,0.6)]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Bottom: End-to-end encrypted with Padlock */}
      <div className="flex items-center space-x-2 text-xs font-normal text-muted-foreground">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <span className="tracking-wide text-[11px]">End-to-end encrypted</span>
      </div>
    </div>
  );
}
