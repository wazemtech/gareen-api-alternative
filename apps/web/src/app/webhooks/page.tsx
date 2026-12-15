'use client';

import React, { Suspense, useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useInstances } from '../../hooks/use-instances';
import { apiClient } from '../../lib/api-client';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import {
  Webhook,
  Send,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Smartphone,
  Eye,
  Key,
  Shield,
  Layers,
} from 'lucide-react';

interface WebhookDeliveryItem {
  id: string;
  instanceId: string;
  event: string;
  url: string;
  payload: any;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  statusCode?: number | null;
  attempts: number;
  lastError?: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function WebhooksPage() {
  return <Suspense fallback={<p>Loading webhooks…</p>}><WebhooksConsole /></Suspense>;
}

function WebhooksConsole() {
  const search = useSearchParams();
  const formInstance = useRef('');
  const { data: instances, refetch: refetchInstances } = useInstances();
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('');

  // Selected instance object
  const currentInstance = instances?.find((i) => i.id === selectedInstanceId);

  // Webhook config form
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [configSuccess, setConfigSuccess] = useState('');

  // Deliveries list
  const [deliveries, setDeliveries] = useState<WebhookDeliveryItem[]>([]);
  const [isLoadingDeliveries, setIsLoadingDeliveries] = useState(false);
  const [inspectPayload, setInspectPayload] = useState<any | null>(null);

  // Simulator state
  const [simulating, setSimulating] = useState(false);
  const [simFeedback, setSimFeedback] = useState<string | null>(null);

  // Set default connected instance
  useEffect(() => {
    if (instances && instances.length > 0 && !selectedInstanceId) {
      const requested = search.get('instance');
      if (requested) { setSelectedInstanceId(requested); return; }
      const connected = instances.find((i) => i.status === 'CONNECTED');
      if (connected) setSelectedInstanceId(connected.id);
      else setSelectedInstanceId(instances[0].id);
    }
  }, [instances, selectedInstanceId, search]);

  useEffect(() => { if (search.get('instance')) setSelectedInstanceId(search.get('instance')!); }, [search]);

  // Sync inputs with current instance
  useEffect(() => {
    if (currentInstance && formInstance.current !== currentInstance.id) {
      formInstance.current = currentInstance.id;
      setWebhookUrl(currentInstance.webhookUrl || '');
      setWebhookSecret('');
    }
  }, [currentInstance]);

  // Fetch delivery history
  const fetchDeliveries = async (instId: string) => {
    if (!instId) return;
    setIsLoadingDeliveries(true);
    try {
      const res = await apiClient.get<{ success: boolean; data: WebhookDeliveryItem[] }>(
        `/instances/${instId}/webhooks/deliveries`
      );
      if (res.data?.data) {
        setDeliveries(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load webhook deliveries', err);
    } finally {
      setIsLoadingDeliveries(false);
    }
  };

  useEffect(() => {
    if (selectedInstanceId) {
      fetchDeliveries(selectedInstanceId);
    }
  }, [selectedInstanceId]);

  // Save webhook URL and secret
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstanceId) return;

    setIsSavingConfig(true);
    setConfigSuccess('');
    try {
      await apiClient.patch(`/instances/${selectedInstanceId}`, {
        webhookUrl: webhookUrl.trim(),
        ...(webhookSecret.trim() ? { webhookSecret: webhookSecret.trim() } : {}),
      });
      setConfigSuccess('Webhook configuration successfully saved!');
      refetchInstances();
      setTimeout(() => setConfigSuccess(''), 4000);
    } catch (err: any) {
      alert(`Error saving webhook: ${err?.response?.data?.error?.message || err?.message}`);
    } finally {
      setIsSavingConfig(false);
    }
  };

  // Trigger test ping
  const handleTestPing = async () => {
    if (!selectedInstanceId) return;
    setSimulating(true);
    setSimFeedback(null);
    try {
      const res = await apiClient.post(`/instances/${selectedInstanceId}/webhooks/test`);
      setSimFeedback('Test ping dispatched to BullMQ inbound queue! Refresh in a few seconds to see delivery.');
      setTimeout(() => fetchDeliveries(selectedInstanceId), 2000);
    } catch (err: any) {
      setSimFeedback(`Failed to trigger ping: ${err?.response?.data?.error?.message || err?.message}`);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center space-x-3">
            <span>Webhooks</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Receive message events in your app and inspect webhook deliveries.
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Webhook Settings & Simulator (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Settings Card */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center space-x-2 text-foreground">
                <Shield className="h-4 w-4 text-secondary-foreground" />
                <span>Endpoint Configuration</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Receives stanzas for incoming text, button responses, and status changes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveConfig} className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Webhook Destination URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://yourserver.com/api/webhook"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground focus:border-primary focus:outline-none"
                  />
                  <span className="text-[11px] text-muted-foreground mt-1 block">
                    Dispatched via POST with exponential backoff retry on HTTP 5xx.
                  </span>
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Webhook Secret (HMAC Verification)
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="e.g. whsec_0b4d22d69d4a140362e7"
                    value={webhookSecret}
                    onChange={(e) => setWebhookSecret(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground focus:border-primary focus:outline-none"
                  />
                  <span className="text-[11px] text-muted-foreground mt-1 block">
                    Leave blank to keep the current secret. Payloads use <code className="text-muted-foreground">X-Gareen-Signature: sha256=...</code>
                  </span>
                </div>

                {configSuccess && (
                  <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/30 text-foreground text-xs flex items-center space-x-2">
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
                    <span>{configSuccess}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSavingConfig}
                    className="bg-primary hover:bg-primary text-foreground"
                  >
                    {isSavingConfig ? 'Saving...' : 'Save Configuration'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!webhookUrl || simulating}
                    onClick={handleTestPing}
                    className="text-xs"
                  >
                    <Send className="h-3.5 w-3.5 mr-1 text-secondary-foreground" />
                    <span>Trigger Test Ping</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Feedback */}
          {simFeedback && (
            <div className="p-3 rounded-xl bg-background border border-border text-xs text-foreground flex items-start space-x-2">
              <Clock className="h-4 w-4 text-secondary-foreground flex-shrink-0 mt-0.5" />
              <span>{simFeedback}</span>
            </div>
          )}

          {/* Webhook Events Supported */}
          <Card className="border-border bg-background">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Dispatched Event Types
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <div className="flex items-center justify-between p-2 rounded bg-background border border-border">
                <code className="text-secondary-foreground font-mono text-[11px]">message.received</code>
                <span className="text-[10px] text-muted-foreground">Incoming text or media</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-background border border-border">
                <code className="text-primary font-mono text-[11px]">message:interactive_reply</code>
                <span className="text-[10px] text-muted-foreground">Button clicks & List choices</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-background border border-border">
                <code className="text-secondary-foreground font-mono text-[11px]">connection.update</code>
                <span className="text-[10px] text-muted-foreground">QR, Open, Close, Logout</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Historical Deliveries Table (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-foreground">Delivery Audit Log</h3>
              <p className="text-xs text-muted-foreground">Recent HTTP deliveries dispatched by the inbound queue worker</p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchDeliveries(selectedInstanceId)}
              className="text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${isLoadingDeliveries ? 'animate-spin text-secondary-foreground' : ''}`} />
              <span>Refresh</span>
            </Button>
          </div>

          <Card className="border-border">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-background text-muted-foreground">
                    <th className="p-3 font-semibold">Status</th>
                    <th className="p-3 font-semibold">Event</th>
                    <th className="p-3 font-semibold">HTTP Code</th>
                    <th className="p-3 font-semibold">Attempts</th>
                    <th className="p-3 font-semibold">Time</th>
                    <th className="p-3 font-semibold text-right">Payload</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {deliveries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">
                        No webhook delivery attempts logged yet.
                      </td>
                    </tr>
                  ) : (
                    deliveries.map((del) => (
                      <tr key={del.id} className="hover:bg-background transition-colors">
                        <td className="p-3">
                          <span
                            className={`font-semibold ${
                              del.status === 'SUCCESS'
                                ? 'text-secondary-foreground'
                                : del.status === 'FAILED'
                                ? 'text-primary'
                                : 'text-secondary-foreground'
                            }`}
                          >
                            {del.status}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-foreground">
                          {del.event}
                        </td>
                        <td className="p-3">
                          <span className="font-mono text-foreground">
                            {del.statusCode ? `${del.statusCode}` : '—'}
                          </span>
                        </td>
                        <td className="p-3 text-muted-foreground">{del.attempts}</td>
                        <td className="p-3 font-mono text-[10px] text-muted-foreground">
                          {new Date(del.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => setInspectPayload(del.payload)}
                            className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-colors"
                            title="Inspect JSON Payload"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>

      {/* JSON Payload Inspector Modal */}
      {inspectPayload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-2xl border border-border bg-background p-6 shadow-2xl">
            <h3 className="text-base font-bold text-foreground mb-2">Webhook JSON Payload</h3>
            <div className="rounded-xl bg-background p-4 border border-border font-mono text-xs text-secondary-foreground max-h-96 overflow-y-auto whitespace-pre-wrap">
              {JSON.stringify(inspectPayload, null, 2)}
            </div>
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={() => setInspectPayload(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
