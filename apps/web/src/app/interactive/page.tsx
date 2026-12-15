'use client';

import React, { useState, useEffect } from 'react';
import { useInstances } from '../../hooks/use-instances';
import { apiClient } from '../../lib/api-client';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import {
  Sparkles,
  Send,
  Plus,
  Trash2,
  ExternalLink,
  PhoneCall,
  Copy,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Menu,
  Check,
  CheckCheck,
  Clock,
} from 'lucide-react';

type InteractiveMode = 'BUTTONS' | 'CTA' | 'LIST';

export default function InteractiveStudioPage() {
  const { data: instances, isLoading: loadingInstances } = useInstances();
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('');

  // Mode: BUTTONS, CTA, LIST
  const [mode, setMode] = useState<InteractiveMode>('BUTTONS');

  // Common fields
  const [to, setTo] = useState('03230284330');
  const [header, setHeader] = useState('Exclusive Announcement');
  const [body, setBody] = useState('Hello! Welcome to Gareen WhatsApp Engine. Please tap an option below to proceed:');
  const [footer, setFooter] = useState('Powered by Gareen Protocol API');

  // Mode 1: Quick Reply Buttons
  const [quickButtons, setQuickButtons] = useState([
    { id: '1', text: 'Confirm Order' },
    { id: '2', text: 'Talk to Agent' },
    { id: '3', text: 'Decline Offer' },
  ]);

  // Mode 2: CTA Actions
  const [ctaActions, setCtaActions] = useState([
    { type: 'url' as const, displayText: 'Visit Web Portal', url: 'https://gareen.dev' },
    { type: 'call' as const, displayText: 'Call Hotline', phoneNumber: '+923001234567' },
    { type: 'copy' as const, displayText: 'Copy Coupon CODE', copyCode: 'VIPDISCOUNT50' },
  ]);

  // Mode 3: List Menu
  const [listTitle, setListTitle] = useState('Gareen Services Catalog');
  const [listButtonText, setListButtonText] = useState('View Options');
  const [listSections, setListSections] = useState([
    {
      title: 'WhatsApp Automation',
      rows: [
        { id: 'opt_broadcast', title: 'Broadcast Campaigns', description: 'Zero-reupload MMG CDN multi-contact relay' },
        { id: 'opt_chatbot', title: 'Interactive Flow Bot', description: 'Multi-device native buttons and menu drawer' },
      ],
    },
    {
      title: 'Customer Care & SLA',
      rows: [
        { id: 'opt_agent', title: 'Connect to Live Agent', description: 'Escalate to human support desk' },
      ],
    },
  ]);

  // Sending state
  const [isSending, setIsSending] = useState(false);
  const [responseLog, setResponseLog] = useState<{
    success: boolean;
    messageId?: string;
    status?: string;
    error?: string;
    timestamp: string;
  } | null>(null);

  // Set default connected instance
  useEffect(() => {
    if (instances && instances.length > 0 && !selectedInstanceId) {
      const connected = instances.find((i) => i.status === 'CONNECTED');
      if (connected) {
        setSelectedInstanceId(connected.id);
      } else {
        setSelectedInstanceId(instances[0].id);
      }
    }
  }, [instances, selectedInstanceId]);

  // Submit handler
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstanceId) {
      setResponseLog({
        success: false,
        error: 'Please select an instance first.',
        timestamp: new Date().toLocaleTimeString(),
      });
      return;
    }

    const currentInstance = instances?.find((i) => i.id === selectedInstanceId);
    if (!currentInstance || currentInstance.status !== 'CONNECTED') {
      setResponseLog({
        success: false,
        error: `Instance "${currentInstance?.name || 'Selected'}" is currently ${currentInstance?.status || 'DISCONNECTED'}. Please go to the Instances page (/instances) and connect / scan QR first.`,
        timestamp: new Date().toLocaleTimeString(),
      });
      return;
    }

    setIsSending(true);
    setResponseLog(null);

    try {
      let endpoint = '';
      let payload: any = {};

      if (mode === 'BUTTONS') {
        endpoint = `/instances/${selectedInstanceId}/messages/interactive-buttons`;
        payload = {
          to,
          header: header || undefined,
          body,
          footer: footer || undefined,
          buttons: quickButtons.map((b) => ({
            buttonId: b.id,
            buttonText: b.text,
          })),
        };
      } else if (mode === 'CTA') {
        endpoint = `/instances/${selectedInstanceId}/messages/cta-buttons`;
        payload = {
          to,
          header: header || undefined,
          body,
          footer: footer || undefined,
          actions: ctaActions,
        };
      } else if (mode === 'LIST') {
        endpoint = `/instances/${selectedInstanceId}/messages/interactive-list`;
        payload = {
          to,
          title: listTitle,
          body,
          footer: footer || undefined,
          buttonText: listButtonText,
          sections: listSections.map((s) => ({
            title: s.title,
            rows: s.rows.map((r) => ({
              rowId: r.id || (r as any).rowId,
              id: r.id || (r as any).rowId,
              title: r.title,
              description: r.description,
            })),
          })),
        };
      }

      const res = await apiClient.post(endpoint, payload);
      const data = res.data?.data;

      setResponseLog({
        success: true,
        messageId: data?.messageId,
        status: data?.status || 'QUEUED',
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err: any) {
      setResponseLog({
        success: false,
        error: err?.response?.data?.error?.message || err?.message || 'Failed to dispatch interactive message',
        timestamp: new Date().toLocaleTimeString(),
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center space-x-3">
            <span>Interactive messages</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Build buttons and menus, preview the result, then send.
          </p>
        </div>

        {/* Instance Selector */}
        <div className="flex items-center space-x-2 bg-background border border-border rounded-xl px-3 py-1.5 self-start sm:self-auto">
          <Smartphone className="h-4 w-4 text-secondary-foreground" />
          <div className="text-xs">
            <span className="text-muted-foreground mr-1.5">Instance:</span>
            <select
              value={selectedInstanceId}
              onChange={(e) => setSelectedInstanceId(e.target.value)}
              className="bg-transparent text-foreground font-medium focus:outline-none cursor-pointer"
            >
              {instances?.map((i) => (
                <option key={i.id} value={i.id} className="bg-background text-foreground">
                  {i.name} ({i.status})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Form (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Mode Selector Tabs */}
          <div className="console-tabs">
            <button
              type="button"
              aria-pressed={mode === 'BUTTONS'}
              onClick={() => setMode('BUTTONS')}
              className={`flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                mode === 'BUTTONS'
                  ? 'bg-primary text-foreground shadow-md shadow-purple-900/30'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>Quick Reply</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === 'CTA'}
              onClick={() => setMode('CTA')}
              className={`flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                mode === 'CTA'
                  ? 'bg-primary text-foreground shadow-md shadow-purple-900/30'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>Call-to-Action</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === 'LIST'}
              onClick={() => setMode('LIST')}
              className={`flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                mode === 'LIST'
                  ? 'bg-primary text-foreground shadow-md shadow-purple-900/30'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>Sectioned Menu</span>
            </button>
          </div>

          <form onSubmit={handleSend} className="console-form space-y-5">
            {/* Recipient Number */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">
                    Recipient Phone Number (with Country Code) *
                  </label>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[11px] text-muted-foreground">Quick Test:</span>
                    <button
                      type="button"
                      onClick={() => setTo('03230284330')}
                      className="text-[11px] font-mono text-primary hover:underline px-1.5 py-0.5 bg-primary/10 rounded"
                    >
                      03230284330
                    </button>
                    <button
                      type="button"
                      onClick={() => setTo('923252723032')}
                      className="text-[11px] font-mono text-primary hover:underline px-1.5 py-0.5 bg-primary/10 rounded"
                    >
                      03252723032
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  placeholder="e.g. 03230284330 or 923001234567"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-foreground font-mono placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                />
              </CardContent>
            </Card>

            {/* Message Content */}
            <Card>
              <CardHeader className="pb-3 pt-4 px-4">
                <CardTitle className="text-sm">Message Content</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Header Title (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Order Confirmation"
                    value={header}
                    onChange={(e) => setHeader(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-foreground mb-1">
                    Body Message Text *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Type your WhatsApp message..."
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Footer Subtitle (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Reply STOP to unsubscribe"
                    value={footer}
                    onChange={(e) => setFooter(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Dynamic Controls based on Mode */}
            {mode === 'BUTTONS' && (
              <Card>
                <CardHeader className="pb-3 pt-4 px-4 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-sm">Quick Reply Buttons (Max 3)</CardTitle>
                    <CardDescription className="text-xs">Users can tap a button to send an instant response</CardDescription>
                  </div>
                  {quickButtons.length < 3 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setQuickButtons([
                          ...quickButtons,
                          { id: String(quickButtons.length + 1), text: `Option ${quickButtons.length + 1}` },
                        ])
                      }
                      className="text-xs h-7 px-2"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Add Button
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-2.5">
                  {quickButtons.map((btn, idx) => (
                    <div key={idx} className="flex items-center space-x-2 bg-background p-2 rounded-lg border border-border">
                      <div className="w-16">
                        <span className="text-[10px] text-muted-foreground block">Button ID</span>
                        <input
                          type="text"
                          value={btn.id}
                          onChange={(e) => {
                            const copy = [...quickButtons];
                            copy[idx].id = e.target.value;
                            setQuickButtons(copy);
                          }}
                          className="w-full rounded bg-background border border-border px-2 py-1 text-xs text-foreground"
                        />
                      </div>
                      <div className="flex-1">
                        <span className="text-[10px] text-muted-foreground block">Label Text (Max 20 chars)</span>
                        <input
                          type="text"
                          maxLength={25}
                          value={btn.text}
                          onChange={(e) => {
                            const copy = [...quickButtons];
                            copy[idx].text = e.target.value;
                            setQuickButtons(copy);
                          }}
                          className="w-full rounded bg-background border border-border px-2 py-1 text-xs text-foreground"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (quickButtons.length > 1) {
                            setQuickButtons(quickButtons.filter((_, i) => i !== idx));
                          }
                        }}
                        disabled={quickButtons.length <= 1}
                        className="p-1.5 text-muted-foreground hover:text-primary disabled:opacity-30 mt-3"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {mode === 'CTA' && (
              <Card>
                <CardHeader className="pb-3 pt-4 px-4 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-sm">Call-to-Action Buttons (Max 3)</CardTitle>
                    <CardDescription className="text-xs">Website URL, Telephone dialer, or One-tap copy code</CardDescription>
                  </div>
                  {ctaActions.length < 3 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCtaActions([
                          ...ctaActions,
                          { type: 'url', displayText: 'More Info', url: 'https://gareen.dev' },
                        ])
                      }
                      className="text-xs h-7 px-2"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Add Action
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-3">
                  {ctaActions.map((action, idx) => (
                    <div key={idx} className="bg-background p-3 rounded-lg border border-border space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          {action.type === 'url' && <ExternalLink className="h-4 w-4 text-secondary-foreground" />}
                          {action.type === 'call' && <PhoneCall className="h-4 w-4 text-secondary-foreground" />}
                          {action.type === 'copy' && <Copy className="h-4 w-4 text-secondary-foreground" />}
                          <select
                            value={action.type}
                            onChange={(e) => {
                              const copy = [...ctaActions];
                              const newType = e.target.value as 'url' | 'call' | 'copy';
                              copy[idx] = {
                                type: newType,
                                displayText: copy[idx].displayText,
                                ...(newType === 'url' ? { url: 'https://gareen.dev' } : {}),
                                ...(newType === 'call' ? { phoneNumber: '+923001234567' } : {}),
                                ...(newType === 'copy' ? { copyCode: 'CODE123' } : {}),
                              } as any;
                              setCtaActions(copy);
                            }}
                            className="bg-background border border-border rounded px-2 py-1 text-xs text-foreground"
                          >
                            <option value="url">Website URL (Open Link)</option>
                            <option value="call">Call Phone Number</option>
                            <option value="copy">Copy Code to Clipboard</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (ctaActions.length > 1) {
                              setCtaActions(ctaActions.filter((_, i) => i !== idx));
                            }
                          }}
                          disabled={ctaActions.length <= 1}
                          className="p-1 text-muted-foreground hover:text-primary disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-muted-foreground block mb-0.5">Button Label</label>
                          <input
                            type="text"
                            value={action.displayText}
                            onChange={(e) => {
                              const copy = [...ctaActions];
                              copy[idx].displayText = e.target.value;
                              setCtaActions(copy);
                            }}
                            className="w-full rounded bg-background border border-border px-2 py-1 text-xs text-foreground"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground block mb-0.5">
                            {action.type === 'url' ? 'URL (https://...)' : action.type === 'call' ? 'Phone Number (+92...)' : 'Copyable Code / Voucher'}
                          </label>
                          <input
                            type="text"
                            value={
                              action.type === 'url'
                                ? (action as any).url || ''
                                : action.type === 'call'
                                ? (action as any).phoneNumber || ''
                                : (action as any).copyCode || ''
                            }
                            onChange={(e) => {
                              const copy = [...ctaActions];
                              if (action.type === 'url') (copy[idx] as any).url = e.target.value;
                              if (action.type === 'call') (copy[idx] as any).phoneNumber = e.target.value;
                              if (action.type === 'copy') (copy[idx] as any).copyCode = e.target.value;
                              setCtaActions(copy);
                            }}
                            className="w-full rounded bg-background border border-border px-2 py-1 text-xs text-foreground font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {mode === 'LIST' && (
              <Card>
                <CardHeader className="pb-3 pt-4 px-4">
                  <CardTitle className="text-sm">Sectioned Menu Configuration</CardTitle>
                  <CardDescription className="text-xs">Opens a popup drawer on the user&apos;s phone with multi-choice options</CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-muted-foreground block mb-1">Menu Drawer Title</label>
                      <input
                        type="text"
                        value={listTitle}
                        onChange={(e) => setListTitle(e.target.value)}
                        className="w-full rounded bg-background border border-border px-2.5 py-1.5 text-xs text-foreground"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted-foreground block mb-1">Button Trigger Text</label>
                      <input
                        type="text"
                        value={listButtonText}
                        onChange={(e) => setListButtonText(e.target.value)}
                        className="w-full rounded bg-background border border-border px-2.5 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  </div>

                  <div className="border-t border-border pt-2 space-y-2">
                    <span className="text-xs font-semibold text-foreground block">Sections & Rows</span>
                    {listSections.map((sec, sIdx) => (
                      <div key={sIdx} className="rounded-lg bg-background p-2.5 border border-border space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-primary font-medium">Section: {sec.title}</span>
                          <span className="text-[10px] text-muted-foreground">{sec.rows.length} rows</span>
                        </div>
                        {sec.rows.map((r, rIdx) => (
                          <div key={rIdx} className="bg-background p-2 rounded text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-foreground">{r.title}</span>
                              <span className="text-[10px] font-mono text-muted-foreground">ID: {r.id}</span>
                            </div>
                            {r.description && <p className="text-[11px] text-muted-foreground">{r.description}</p>}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Submit Action */}
            <div className="pt-2 flex items-center justify-between">
              <Button
                type="submit"
                disabled={isSending}
                className="w-full py-2.5 flex items-center justify-center space-x-2 bg-gradient-to-r from-primary to-primary hover:from-primary hover:to-primary text-foreground font-semibold shadow-lg shadow-purple-900/40"
              >
                <Send className="h-4 w-4" />
                <span>{isSending ? 'Sending…' : 'Send Interactive Message'}</span>
              </Button>
            </div>

            {/* Response Banner */}
            {responseLog && (
              <div
                className={`rounded-xl border p-4 text-xs animate-in fade-in duration-200 ${
                  responseLog.success
                    ? 'border-primary/30 bg-primary/5 text-foreground'
                    : 'border-primary/30 bg-primary/5 text-foreground'
                }`}
              >
                <div className="flex items-center space-x-2 font-bold mb-1">
                  {responseLog.success ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-secondary-foreground" />
                      <span>Message Successfully Queued!</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-4 w-4 text-primary" />
                      <span>Dispatch Failed</span>
                    </>
                  )}
                </div>
                {responseLog.messageId && (
                  <p className="font-mono text-[11px] text-foreground">
                    Message ID: <span className="text-foreground">{responseLog.messageId}</span> | Status: <span className="text-secondary-foreground font-semibold">{responseLog.status}</span>
                  </p>
                )}
                {responseLog.error && <p className="text-xs text-primary mt-1">{responseLog.error}</p>}
                <span className="text-[10px] text-muted-foreground mt-1 block">Logged at {responseLog.timestamp}</span>
              </div>
            )}
          </form>
        </div>

        {/* Right WhatsApp Mobile Preview Mockup (5 cols) */}
        <div className="lg:col-span-5 sticky top-24">
          <div className="text-center mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live WhatsApp Device Preview
            </span>
          </div>

          {/* Smartphone Frame */}
          <div className="relative mx-auto w-full max-w-[340px] rounded-[40px] border-[8px] border-border bg-background p-3 shadow-2xl overflow-hidden ring-1 ring-border">
            {/* Top Speaker / Camera Notch */}
            <div className="mx-auto h-4 w-28 rounded-b-xl bg-muted mb-2 flex items-center justify-center">
              <div className="h-1.5 w-1.5 rounded-full bg-background" />
            </div>

            {/* WhatsApp App Header */}
            <div className="bg-primary/5 border border-primary/60 rounded-t-2xl p-2.5 flex items-center space-x-2.5 text-foreground">
              <div className="h-7 w-7 rounded-full bg-primary flex items-center justify-center text-xs font-bold">
                G
              </div>
              <div className="flex-1 leading-none">
                <span className="font-bold text-xs">Gareen Verified Bot</span>
                <span className="text-[9px] text-foreground block mt-0.5">online</span>
              </div>
            </div>

            {/* Chat Body Mockup Area */}
            <div
              className="bg-background p-3 rounded-b-2xl min-h-[380px] flex flex-col justify-end space-y-3"
              style={{
                backgroundImage: 'radial-gradient(#1f2c34 1px, transparent 1px)',
                backgroundSize: '16px 16px',
              }}
            >
              {/* WhatsApp Speech Bubble */}
              <div className="rounded-2xl rounded-tl-none bg-background text-foreground p-3 shadow-md max-w-[95%] border border-border space-y-2 animate-in fade-in duration-150">
                {header && (
                  <p className="text-xs font-bold text-secondary-foreground tracking-tight leading-tight">
                    {header}
                  </p>
                )}

                <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">
                  {body || 'Type your message body...'}
                </p>

                {footer && (
                  <p className="text-[10px] text-muted-foreground pt-1 border-t border-border">
                    {footer}
                  </p>
                )}

                <div className="flex items-center justify-end space-x-1 text-[9px] text-muted-foreground pt-0.5">
                  <span>12:00 PM</span>
                  <CheckCheck className="h-3 w-3 text-secondary-foreground" />
                </div>
              </div>

              {/* NativeFlow Buttons or CTA or Menu Button Preview */}
              {mode === 'BUTTONS' && (
                <div className="space-y-1.5 max-w-[95%]">
                  {quickButtons.map((b, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-background border border-border py-2 px-3 text-center text-xs font-semibold text-secondary-foreground hover:bg-muted transition-colors cursor-pointer shadow-sm flex items-center justify-center space-x-1.5"
                    >
                      <Sparkles className="h-3 w-3 text-primary" />
                      <span>{b.text || `Button ${i + 1}`}</span>
                    </div>
                  ))}
                </div>
              )}

              {mode === 'CTA' && (
                <div className="space-y-1.5 max-w-[95%]">
                  {ctaActions.map((a, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-background border border-border py-2 px-3 text-center text-xs font-semibold text-secondary-foreground hover:bg-muted transition-colors cursor-pointer shadow-sm flex items-center justify-center space-x-1.5"
                    >
                      {a.type === 'url' && <ExternalLink className="h-3 w-3" />}
                      {a.type === 'call' && <PhoneCall className="h-3 w-3 text-secondary-foreground" />}
                      {a.type === 'copy' && <Copy className="h-3 w-3 text-secondary-foreground" />}
                      <span>{a.displayText || 'Action Button'}</span>
                    </div>
                  ))}
                </div>
              )}

              {mode === 'LIST' && (
                <div className="max-w-[95%]">
                  <div className="rounded-xl bg-background border border-border py-2 px-3 text-center text-xs font-semibold text-secondary-foreground hover:bg-muted transition-colors cursor-pointer shadow-sm flex items-center justify-center space-x-1.5">
                    <Menu className="h-3.5 w-3.5" />
                    <span>{listButtonText || 'View Options'}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
