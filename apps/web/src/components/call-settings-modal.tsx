'use client';

import React, { useEffect, useState } from 'react';
import { PhoneOff, X, Phone, PhoneMissed, MessageSquare, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCallSettings, useUpdateCallSettings } from '../hooks/use-instances';

interface CallSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  instanceId: string;
  instanceName: string;
}

export function CallSettingsModal({ isOpen, onClose, instanceId, instanceName }: CallSettingsModalProps) {
  const { data: settings, isLoading } = useCallSettings(instanceId);
  const updateMutation = useUpdateCallSettings(instanceId);

  const [disableIncomingCalls, setDisableIncomingCalls] = useState(false);
  const [simulateCalling, setSimulateCalling] = useState(true);
  const [autoRejectCallMessage, setAutoRejectCallMessage] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    if (settings) {
      setDisableIncomingCalls(settings.disableIncomingCalls);
      setSimulateCalling(settings.simulateCalling);
      setAutoRejectCallMessage(settings.autoRejectCallMessage || '');
    }
  }, [settings]);

  useEffect(() => {
    if (saveStatus === 'saved' || saveStatus === 'error') {
      const t = setTimeout(() => setSaveStatus('idle'), 3000);
      return () => clearTimeout(t);
    }
  }, [saveStatus]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setSaveStatus('saving');
    try {
      await updateMutation.mutateAsync({
        disableIncomingCalls,
        simulateCalling,
        autoRejectCallMessage: autoRejectCallMessage.trim() || null,
      });
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-border bg-background shadow-2xl"
        style={{ boxShadow: '0 0 60px rgba(239,68,68,0.08)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 border border-primary/20">
              <PhoneOff className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">Call Suppression</h2>
              <p className="text-xs text-muted-foreground truncate max-w-[200px]">{instanceName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {/* Master Toggle */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted px-4 py-3">
                <div className="flex items-center gap-3">
                  <PhoneOff className="h-4 w-4 text-primary shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Disable Incoming Calls</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Suppress all incoming voice &amp; video calls on this instance
                    </p>
                  </div>
                </div>
                <button
                  id="call-suppression-toggle"
                  onClick={() => setDisableIncomingCalls(!disableIncomingCalls)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none ${
                    disableIncomingCalls ? 'bg-primary' : 'bg-muted'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
                      disableIncomingCalls ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Mode Selection (only when suppression is on) */}
              {disableIncomingCalls && (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Suppression Mode
                  </p>

                  {/* Silent Drop — No Answer */}
                  <button
                    id="mode-silent-drop"
                    onClick={() => setSimulateCalling(true)}
                    className={`w-full flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 ${
                      simulateCalling
                        ? 'border-primary/40 bg-primary/5 ring-1 ring-emerald-500/20'
                        : 'border-border bg-muted hover:border-border'
                    }`}
                  >
                    <div className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center ${
                      simulateCalling ? 'border-primary' : 'border-border'
                    }`}>
                      {simulateCalling && <span className="h-2 w-2 rounded-full bg-primary block" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-secondary-foreground" />
                        <p className="text-sm font-medium text-foreground">
                          Silent Drop — No Answer{' '}
                          <span className="text-xs font-normal text-secondary-foreground">(Recommended)</span>
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        Caller sees <strong className="text-foreground">"Ringing"</strong> briefly, then{' '}
                        <strong className="text-foreground">"No Answer"</strong> after ~25s.{' '}
                        Looks like a real person who missed the call — bot identity stays hidden.
                      </p>
                      <p className="text-xs text-secondary-foreground mt-1 leading-relaxed">
                        ⚠️ "Calling → No Answer" is the best achievable behavior. WhatsApp servers
                        automatically show "Ringing" when any linked device is online — this cannot be bypassed.
                      </p>
                    </div>
                  </button>

                  {/* Hard Reject — Call Declined */}
                  <button
                    id="mode-hard-reject"
                    onClick={() => setSimulateCalling(false)}
                    className={`w-full flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 ${
                      !simulateCalling
                        ? 'border-primary/40 bg-primary/5 ring-1 ring-orange-500/20'
                        : 'border-border bg-muted hover:border-border'
                    }`}
                  >
                    <div className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center ${
                      !simulateCalling ? 'border-primary' : 'border-border'
                    }`}>
                      {!simulateCalling && <span className="h-2 w-2 rounded-full bg-primary block" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <PhoneMissed className="h-3.5 w-3.5 text-secondary-foreground" />
                        <p className="text-sm font-medium text-foreground">Hard Reject — Call Declined</p>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        Caller sees <strong className="text-foreground">"Ringing"</strong> for 1–2s,
                        then <strong className="text-foreground">"Call Declined"</strong> immediately.
                        Fastest but clearly reveals the number is automated.
                      </p>
                    </div>
                  </button>

                  {/* Auto-Reply */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-3.5 w-3.5 text-secondary-foreground" />
                      <p className="text-xs font-medium text-foreground">
                        Auto-Reply Message{' '}
                        <span className="text-muted-foreground font-normal">(optional)</span>
                      </p>
                    </div>
                    <textarea
                      id="auto-reply-message"
                      value={autoRejectCallMessage}
                      onChange={(e) => setAutoRejectCallMessage(e.target.value)}
                      placeholder="e.g. This is an automated support number. Voice calls are not supported — please drop your query here."
                      rows={3}
                      maxLength={500}
                      className="w-full rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground placeholder-muted-foreground resize-none focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-blue-500/20 transition-colors"
                    />
                    <p className="text-xs text-muted-foreground text-right">
                      {autoRejectCallMessage.length}/500 &nbsp;·&nbsp; Sent ~4s after call suppression
                    </p>
                  </div>
                </div>
              )}

              {/* Info when disabled */}
              {!disableIncomingCalls && (
                <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted px-4 py-3">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted block" />
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Call suppression is <strong className="text-muted-foreground">disabled</strong>. Enable the toggle
                    above to prevent incoming WhatsApp calls on this instance.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border px-6 py-4">
          <div className="flex items-center gap-2 text-sm h-5">
            {saveStatus === 'saved' && (
              <span className="flex items-center gap-1.5 text-secondary-foreground">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved successfully
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="flex items-center gap-1.5 text-primary">
                <AlertCircle className="h-3.5 w-3.5" />
                Failed to save
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted"
            >
              Cancel
            </button>
            <button
              id="save-call-settings"
              onClick={handleSave}
              disabled={saveStatus === 'saving' || isLoading}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-primary hover:bg-primary text-primary-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saveStatus === 'saving' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <PhoneOff className="h-3.5 w-3.5" />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
