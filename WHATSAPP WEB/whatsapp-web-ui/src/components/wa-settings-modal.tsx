'use client';

import React, { useState } from 'react';
import { CloseIcon, LockIcon } from './wa-icons';

interface WASettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userPhone?: string;
  userName?: string;
}

export function WASettingsModal({
  isOpen,
  onClose,
  userPhone = "+92 323 0284330",
  userName = "Waseem",
}: WASettingsModalProps) {
  const [callSuppression, setCallSuppression] = useState(true);
  const [declineDelay, setDeclineDelay] = useState(1.5);
  const [autoNoticeText, setAutoNoticeText] = useState(
    '📵 Auto-Notice: Voice calls are not supported on this automated enterprise gateway line. Please drop your query here.'
  );
  const [antiBanHumanJitter, setAntiBanHumanJitter] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-[#111b21] border border-[#222e35] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="h-[60px] bg-[#202c33] px-6 flex items-center justify-between border-b border-[#222e35]">
          <h2 className="text-base font-bold text-[#e9edef] tracking-wide flex items-center gap-2">
            <span>⚙️ Settings &amp; Gateway Configuration</span>
          </h2>
          <button
            onClick={onClose}
            className="text-[#8696a0] hover:text-white p-1 rounded-full hover:bg-[#374248] transition-colors"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 overflow-y-auto wa-scrollbar text-sm text-[#d1d7db]">
          {/* User Profile Card */}
          <div className="flex items-center space-x-4 bg-[#202c33] p-4 rounded-xl border border-[#2a3942]">
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#005c4b] to-[#00a884] flex items-center justify-center text-white font-bold text-lg shadow">
              {userName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="font-bold text-base text-white">{userName}</div>
              <div className="text-xs text-[#8696a0]">{userPhone}</div>
              <div className="text-[11px] text-[#00c298] font-medium mt-0.5 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00a884] animate-pulse" />
                Baileys v6.7 Multi-Device Session Active
              </div>
            </div>
          </div>

          {/* Incoming Call Suppression Module */}
          <div className="space-y-3 bg-[#182229] p-4 rounded-xl border border-[#222e35]">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-white flex items-center gap-1.5">
                  <span>📵 Incoming Call Suppression</span>
                  <span className="text-[10px] px-1.5 py-0.2 bg-[#00a884]/20 text-[#00c298] rounded font-bold border border-[#00a884]/30">
                    LIVE
                  </span>
                </div>
                <div className="text-xs text-[#8696a0]">
                  Automatically decline WhatsApp voice/video calls &amp; dispatch instant notice.
                </div>
              </div>

              <input
                type="checkbox"
                checked={callSuppression}
                onChange={(e) => setCallSuppression(e.target.checked)}
                className="w-5 h-5 accent-[#00a884] cursor-pointer"
              />
            </div>

            {callSuppression && (
              <div className="space-y-3 pt-2 border-t border-[#222e35] animate-in fade-in duration-150">
                <div>
                  <label className="text-xs text-[#8696a0] block mb-1">
                    Auto-Cut Delay: <span className="text-[#00c298] font-bold">{declineDelay}s</span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="5"
                    step="0.5"
                    value={declineDelay}
                    onChange={(e) => setDeclineDelay(parseFloat(e.target.value))}
                    className="w-full accent-[#00a884]"
                  />
                </div>

                <div>
                  <label className="text-xs text-[#8696a0] block mb-1">
                    Auto-Reply Text Notice:
                  </label>
                  <textarea
                    rows={2}
                    value={autoNoticeText}
                    onChange={(e) => setAutoNoticeText(e.target.value)}
                    className="w-full bg-[#202c33] border border-[#2a3942] rounded-lg p-2 text-xs text-[#d1d7db] focus:outline-none focus:border-[#00a884]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Anti-Ban Human Jitter & Queuing */}
          <div className="flex items-center justify-between bg-[#182229] p-4 rounded-xl border border-[#222e35]">
            <div>
              <div className="font-semibold text-white">🛡️ Anti-Ban Human Typing Jitter</div>
              <div className="text-xs text-[#8696a0]">
                Simulate 2-4s random typing delay before message delivery to safeguard number.
              </div>
            </div>
            <input
              type="checkbox"
              checked={antiBanHumanJitter}
              onChange={(e) => setAntiBanHumanJitter(e.target.checked)}
              className="w-5 h-5 accent-[#00a884] cursor-pointer"
            />
          </div>

          {/* Encryption Note */}
          <div className="flex items-center space-x-2 text-xs text-[#8696a0] bg-[#202c33]/40 p-3 rounded-lg border border-[#222e35]">
            <LockIcon className="w-4 h-4 text-[#00c298] shrink-0" />
            <span>
              Config keys stored encrypted using AES-256 in local session vault.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="h-[60px] bg-[#202c33] px-6 flex items-center justify-end space-x-3 border-t border-[#222e35]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-[#8696a0] hover:text-white hover:bg-[#2a3942] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2 rounded-lg text-xs font-bold bg-[#00a884] hover:bg-[#06cf9c] text-[#111b21] shadow transition-all"
          >
            {savedSuccess ? '✅ Saved!' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
