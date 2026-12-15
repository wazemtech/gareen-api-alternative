'use client';

import React, { useEffect, useState } from 'react';
import { VoiceCallIcon, VideoCallIcon, CloseIcon } from './wa-icons';

interface WACallModalProps {
  isOpen: boolean;
  onClose: () => void;
  contactName: string;
  contactPhone: string;
  callType: 'VOICE' | 'VIDEO';
  onCallSuppressed: () => void;
}

export function WACallModal({
  isOpen,
  onClose,
  contactName,
  contactPhone,
  callType,
  onCallSuppressed,
}: WACallModalProps) {
  const [callState, setCallState] = useState<'RINGING' | 'DECLINED'>('RINGING');

  useEffect(() => {
    if (isOpen) {
      setCallState('RINGING');
      // After 1.5 seconds, simulate the automated call decline & dispatch notice
      const timer = setTimeout(() => {
        setCallState('DECLINED');
        const autoClose = setTimeout(() => {
          onCallSuppressed();
          onClose();
        }, 1200);
        return () => clearTimeout(autoClose);
      }, 1800);

      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose, onCallSuppressed]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150 select-none">
      <div className="bg-[#111b21] border border-[#222e35] rounded-3xl w-full max-w-sm shadow-2xl p-8 flex flex-col items-center text-center space-y-6 animate-in zoom-in-95 duration-200">
        {/* Call Icon / Animation */}
        <div className="relative">
          <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-[#005c4b] to-[#00a884] flex items-center justify-center text-white shadow-xl">
            {callType === 'VOICE' ? (
              <VoiceCallIcon className="w-10 h-10" />
            ) : (
              <VideoCallIcon className="w-10 h-10" />
            )}
          </div>
          {callState === 'RINGING' && (
            <span className="absolute -inset-2 rounded-full border-2 border-[#00a884] animate-ping opacity-60" />
          )}
        </div>

        {/* Contact Info & Call Status */}
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-white">{contactName}</h3>
          <p className="text-xs text-[#8696a0]">{contactPhone}</p>
          <div className="pt-2">
            {callState === 'RINGING' ? (
              <span className="text-sm font-semibold text-[#00c298] animate-pulse flex items-center justify-center gap-1.5">
                <span>WhatsApp {callType === 'VOICE' ? 'Voice' : 'Video'} Call Ringing...</span>
              </span>
            ) : (
              <div className="space-y-1">
                <span className="text-sm font-bold text-red-400">
                  📵 Call Declined by Gateway
                </span>
                <p className="text-[11px] text-[#8696a0]">
                  Suppression Triggered: Auto-dispatching notice message to chat...
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Hangup / Dismiss Button */}
        <div className="pt-4">
          <button
            onClick={onClose}
            className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
            title="Decline"
          >
            <CloseIcon className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
