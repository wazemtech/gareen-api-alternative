'use client';

import React, { useState, useEffect, useRef, useId } from 'react';
import { createPortal } from 'react-dom';
import { InstanceIntegration } from './instance-integration';
import styles from './session-modal.module.css';
import { useInstanceSocket } from '../hooks/use-socket';
import { Button } from './ui/button';
import {
  Loader2,
  QrCode as QrIcon,
  RefreshCw,
  X,
  Smartphone,
  Copy,
  Check,
  Clock,
  AlertCircle,
  KeyRound,
  ArrowRight,
} from 'lucide-react';
import { useTriggerQr, useRequestPairingCode } from '../hooks/use-instances';
import { apiClient } from '../lib/api-client';

interface QrModalProps {
  isOpen: boolean;
  onClose: () => void;
  instanceId: string;
  instanceName: string;
  initialQr?: string | null;
  initialStatus?: string;
  initialPhoneNumber?: string | null;
}

export function QrModal({
  isOpen,
  onClose,
  instanceId,
  instanceName,
  initialQr,
  initialStatus,
  initialPhoneNumber,
}: QrModalProps) {
  const { liveQr, liveStatus } = useInstanceSocket(isOpen ? instanceId : undefined);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const titleId = useId();
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); }
      if (event.key !== 'Tab') return;
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), summary, [tabindex="0"]') || []).filter(element => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      previousFocus?.focus();
    };
  }, [isOpen]);
  const triggerQrMutation = useTriggerQr();
  const requestPairingMutation = useRequestPairingCode();

  // Mode: 'QR' | 'PAIRING_CODE'
  const [activeTab, setActiveTab] = useState<'QR' | 'PAIRING_CODE'>('QR');

  // Pairing code state
  const [phoneNumber, setPhoneNumber] = useState(initialPhoneNumber || '');
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);

  // Pre-key maintenance state
  const [isPruning, setIsPruning] = useState(false);
  const [pruneResult, setPruneResult] = useState<string | null>(null);

  const handlePruneKeys = async () => {
    setIsPruning(true);
    setPruneResult(null);
    try {
      const res = await apiClient.post(`/instances/${instanceId}/prune-keys`, {
        minAgeDays: 0,
        keepLatestCount: 100,
      });
      const data = res.data?.data;
      if (data) {
        setPruneResult(
          `Pruning complete! Kept ${data.keptCount} pre-keys in DB, deleted ${data.deletedCount} stale keys (${data.durationMs}ms).`
        );
      } else {
        setPruneResult('Pre-key pruning request processed.');
      }
    } catch (err: any) {
      setPruneResult(err?.response?.data?.error?.message || 'Could not prune keys. Please try again.');
    } finally {
      setIsPruning(false);
    }
  };

  const currentQr = liveQr || initialQr;
  const currentStatus = liveStatus || initialStatus || 'IDLE';
  const isConnected = currentStatus === 'CONNECTED';

  // Trigger QR on open if not connected and no QR
  useEffect(() => {
    if (isOpen && !isConnected && !currentQr && activeTab === 'QR') {
      triggerQrMutation.mutate(instanceId);
    }
  }, [isOpen, isConnected, currentQr, instanceId, activeTab]);

  // Countdown timer for pairing code
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [countdown]);

  if (!isOpen) return null;

  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPairingError(null);

    const cleanNum = phoneNumber.replace(/\D/g, '');
    if (!cleanNum || cleanNum.length < 8) {
      setPairingError('Please enter a valid phone number with country code (e.g. 923001234567)');
      return;
    }

    try {
      const res = await requestPairingMutation.mutateAsync({
        instanceId,
        phoneNumber: cleanNum,
      });

      if (res?.pairingCode) {
        setPairingCode(res.pairingCode);
        setCountdown(res.expiresIn || 120);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.message || 'Failed to request pairing code';
      setPairingError(msg);
    }
  };

  const handleCopyCode = () => {
    if (!pairingCode) return;
    navigator.clipboard.writeText(pairingCode.replace(/\s+/g, ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return createPortal(
    <div className={styles.overlay} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={styles.dialog}>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>{isConnected ? 'Instance overview' : 'Connect WhatsApp'}</span>
            <h2 id={titleId}>{instanceName}</h2>
            <p className={styles.subtitle}>{isConnected ? 'Connect this account to your software.' : 'Link your account to start using the API.'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close session info" className={styles.closeButton}><X size={20} /></button>
        </header>

        {/* Main Content */}
        {isConnected ? (
          <>
            <InstanceIntegration instanceId={instanceId} phoneNumber={initialPhoneNumber} onClose={onClose} />
            <details className={styles.maintenance}>
              <summary>Advanced maintenance</summary>
              <div className={styles.maintenanceRow}>
                <p>Remove older pre-keys from session storage. Use this only when troubleshooting a connection.</p>
                <Button type="button" size="sm" variant="outline" onClick={handlePruneKeys} disabled={isPruning}>
                  {isPruning ? <Loader2 size={13} className="animate-spin" /> : null}
                  {isPruning ? 'Cleaning…' : 'Clean up pre-keys'}
                </Button>
              </div>
              {pruneResult && <p role="status" className={styles.help}>{pruneResult}</p>}
            </details>
          </>
        ) : (
          <>
            {/* Tab Navigation */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-background rounded-xl border border-border mb-4">
              <button
                type="button"
                onClick={() => setActiveTab('QR')}
                className={`flex items-center justify-center space-x-2 py-2 text-xs font-semibold rounded-lg transition-all ${
                  activeTab === 'QR'
                    ? 'bg-primary text-foreground shadow-md'
                    : 'text-muted-foreground hover:text-foreground hover:bg-background'
                }`}
              >
                <QrIcon className="h-4 w-4" />
                <span>Scan QR Code</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('PAIRING_CODE')}
                className={`flex items-center justify-center space-x-2 py-2 text-xs font-semibold rounded-lg transition-all ${
                  activeTab === 'PAIRING_CODE'
                    ? 'bg-primary text-foreground shadow-md'
                    : 'text-muted-foreground hover:text-foreground hover:bg-background'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>Link with Phone (8-Digit Code)</span>
              </button>
            </div>

            {/* Tab 1: QR Code Scanner */}
            {activeTab === 'QR' && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-background p-6 min-h-[310px]">
                {currentQr ? (
                  <div className="flex flex-col items-center space-y-4">
                    <div className="p-3 bg-white rounded-xl shadow-2xl border border-border">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={currentQr}
                        alt="WhatsApp QR Code"
                        className="w-56 h-56 object-contain rounded-lg"
                      />
                    </div>
                    <div className="text-center space-y-1">
                      <p className="text-xs font-medium text-secondary-foreground">
                        Point your WhatsApp camera at this code
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Open WhatsApp &gt; Settings &gt; Linked Devices &gt; Link a Device
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center space-y-3 py-8 text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-secondary-foreground" />
                    <p className="text-sm text-foreground font-medium">Generating Live QR Stream...</p>
                    <p className="text-xs text-muted-foreground max-w-xs">
                      Connecting Baileys socket to WhatsApp multi-device servers.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: 8-Digit Pairing Code */}
            {activeTab === 'PAIRING_CODE' && (
              <div className="rounded-xl border border-border bg-background p-5 min-h-[310px] flex flex-col justify-between">
                {!pairingCode || countdown === 0 ? (
                  /* Phone Input Form */
                  <form onSubmit={handleRequestPairingCode} className="space-y-4 my-auto">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-foreground flex items-center justify-between">
                        <span>WhatsApp Phone Number</span>
                        <span className="text-[11px] text-muted-foreground">With Country Code</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted-foreground text-sm">
                          +
                        </div>
                        <input
                          type="text"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder="923230284330 or 15551234567"
                          className="w-full pl-7 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-emerald-500 transition-colors font-mono"
                          disabled={requestPairingMutation.isPending}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Apna WhatsApp number country code ke sath darj karein (e.g. 923230284330).
                      </p>
                    </div>

                    {pairingError && (
                      <div className="flex items-start space-x-2 p-3 rounded-xl bg-primary/5 border border-primary/60 text-primary text-xs">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{pairingError}</span>
                      </div>
                    )}

                    <div className="rounded-xl bg-background border border-border p-3 text-xs text-muted-foreground space-y-1.5">
                      <div className="font-semibold text-foreground flex items-center space-x-1.5">
                        <KeyRound className="h-3.5 w-3.5 text-secondary-foreground" />
                        <span>Zero-Camera Linking (Companion Code):</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        WhatsApp ek 8-digit verification code issue karega jise aap mobile app mein enter karke bina QR scan kiye link kar sakte hain.
                      </p>
                    </div>

                    <Button
                      type="submit"
                      disabled={requestPairingMutation.isPending || !phoneNumber.trim()}
                      className="w-full flex items-center justify-center space-x-2 py-2.5"
                    >
                      {requestPairingMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Generating WhatsApp Code...</span>
                        </>
                      ) : (
                        <>
                          <span>Get 8-Digit Pairing Code</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </form>
                ) : (
                  /* Display Generated Code */
                  <div className="flex flex-col items-center justify-center py-2 space-y-4">
                    <div className="text-center space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">Your 8-Digit WhatsApp Code</span>
                      <div className="flex items-center justify-center space-x-3 mt-1">
                        <div className="px-5 py-3 rounded-2xl bg-primary/5 border-2 border-primary/50 text-foreground font-mono text-2xl sm:text-3xl font-bold tracking-widest shadow-lg shadow-emerald-950/50">
                          {pairingCode}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleCopyCode}
                          className="h-12 w-12 p-0 flex items-center justify-center rounded-xl border-border hover:bg-muted"
                          title="Copy Code"
                        >
                          {copied ? (
                            <Check className="h-5 w-5 text-secondary-foreground" />
                          ) : (
                            <Copy className="h-5 w-5 text-foreground" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Timer */}
                    <div className="flex items-center space-x-1.5 text-xs text-secondary-foreground bg-primary/5 px-3 py-1 rounded-full border border-primary/40">
                      <Clock className="h-3.5 w-3.5 animate-pulse" />
                      <span>Expires in {countdown}s</span>
                    </div>

                    {/* Instructions */}
                    <div className="w-full rounded-xl bg-background border border-border p-3 text-xs text-foreground space-y-2">
                      <div className="font-semibold text-secondary-foreground">Mobile Phone Par Kya Karna Hai:</div>
                      <ol className="list-decimal list-inside space-y-1 text-[11px] text-muted-foreground">
                        <li>Apne phone par WhatsApp open karein.</li>
                        <li>
                          <span className="text-foreground">Settings &gt; Linked Devices &gt; Link a Device</span> par tap karein.
                        </li>
                        <li>
                          Screen ke neeche <span className="text-foreground font-medium">"Link with phone number instead"</span> par tap karein.
                        </li>
                        <li>
                          Yeh code enter karein: <span className="font-mono text-foreground font-bold">{pairingCode}</span>
                        </li>
                      </ol>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setPairingCode(null);
                        setCountdown(0);
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4"
                    >
                      Use another phone number
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Footer Actions */}
        <div className={styles.footer}>
          {activeTab === 'QR' && !isConnected ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => triggerQrMutation.mutate(instanceId)}
              disabled={triggerQrMutation.isPending || isConnected}
              className="flex items-center space-x-2"
            >
              <RefreshCw className={`h-4 w-4 ${triggerQrMutation.isPending ? 'animate-spin' : ''}`} />
              <span>Regenerate QR</span>
            </Button>
          ) : (
            <div className="text-[11px] text-muted-foreground">
              {isConnected ? 'Keep your API keys on your server.' : 'Choose QR or Pairing Code'}
            </div>
          )}

          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
