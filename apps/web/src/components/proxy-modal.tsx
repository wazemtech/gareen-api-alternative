'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Shield, X, Check, Globe, RefreshCw, AlertCircle } from 'lucide-react';

interface ProxyModalProps {
  isOpen: boolean;
  onClose: () => void;
  instanceId: string;
  instanceName: string;
  initialProxyUrl?: string | null;
}

export function ProxyModal({
  isOpen,
  onClose,
  instanceId,
  instanceName,
  initialProxyUrl,
}: ProxyModalProps) {
  const queryClient = useQueryClient();
  const [proxyUrl, setProxyUrl] = useState(initialProxyUrl || '');
  const [protocol, setProtocol] = useState<'http' | 'socks5'>('http');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [useRaw, setUseRaw] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!isOpen) return null;

  const handleBuildUrl = () => {
    if (!host || !port) return;
    let auth = '';
    if (username && password) {
      auth = `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`;
    } else if (username) {
      auth = `${encodeURIComponent(username)}@`;
    }
    const built = `${protocol}://${auth}${host}:${port}`;
    setProxyUrl(built);
  };

  const handleSave = async (urlToSave: string | null) => {
    setIsLoading(true);
    setStatusMessage(null);
    try {
      await apiClient.patch(`/instances/${instanceId}`, {
        proxyUrl: urlToSave || null,
      });

      setStatusMessage({
        type: 'success',
        text: urlToSave
          ? 'Proxy settings saved! Restart instance to route traffic through this proxy.'
          : 'Reverted to direct connection. Restart instance to apply.',
      });

      queryClient.invalidateQueries({ queryKey: ['instances'] });
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.response?.data?.error?.message || 'Failed to update proxy settings',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-2xl border border-border bg-background p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center space-x-3 mb-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-foreground">Proxy Routing Configuration</h3>
            <p className="text-xs text-muted-foreground">Instance: <span className="text-secondary-foreground font-mono font-medium">{instanceName}</span></p>
          </div>
        </div>

        <p className="text-xs text-muted-foreground mb-5 leading-relaxed">
          Route this instance&apos;s WhatsApp Baileys socket and media downloads through a dedicated Datacenter or Residential proxy to isolate network identity and mitigate IP bans.
        </p>

        {statusMessage && (
          <div
            className={`mb-4 flex items-center space-x-2 rounded-lg p-3 text-xs border ${
              statusMessage.type === 'success'
                ? 'border-primary/30 bg-primary/10 text-foreground'
                : 'border-primary/30 bg-primary/10 text-primary'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <Check className="h-4 w-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="space-y-4">
          {/* Current Active Proxy Indicator */}
          <div className="rounded-xl border border-border bg-background p-3.5 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <div className="text-xs">
                <span className="text-muted-foreground">Current Route: </span>
                <span className="font-mono font-semibold text-foreground">
                  {initialProxyUrl ? initialProxyUrl.replace(/:[^:@]+@/, ':****@') : 'Direct Server IP (Default)'}
                </span>
              </div>
            </div>
            {initialProxyUrl && (
              <Button
                variant="outline"
                size="sm"
                className="text-[11px] h-7 px-2 text-primary hover:text-foreground border-border"
                onClick={() => handleSave(null)}
                disabled={isLoading}
              >
                Clear Proxy
              </Button>
            )}
          </div>

          {/* Mode Switch: Quick Builder vs Raw URL */}
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-medium text-foreground">Proxy Details</span>
            <button
              type="button"
              onClick={() => setUseRaw(!useRaw)}
              className="text-[11px] text-primary hover:underline"
            >
              {useRaw ? 'Use Form Builder' : 'Enter Raw URL String'}
            </button>
          </div>

          {!useRaw ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">Protocol</label>
                  <select
                    value={protocol}
                    onChange={(e) => setProtocol(e.target.value as any)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  >
                    <option value="http">HTTP / HTTPS</option>
                    <option value="socks5">SOCKS5</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">Host / IP *</label>
                  <input
                    type="text"
                    placeholder="proxy.example.com"
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">Port *</label>
                  <input
                    type="text"
                    placeholder="8080"
                    value={port}
                    onChange={(e) => setPort(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">Username (Optional)</label>
                  <input
                    type="text"
                    placeholder="user"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">Password (Optional)</label>
                  <input
                    type="password"
                    placeholder="pass"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleBuildUrl}
                disabled={!host || !port}
                className="w-full text-xs"
              >
                Compile Form into Proxy URL
              </Button>
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-medium text-foreground mb-1">
              Target Proxy URL
            </label>
            <input
              type="text"
              placeholder="e.g. socks5://user:pass@192.168.1.1:1080 or http://1.2.3.4:8080"
              value={proxyUrl}
              onChange={(e) => setProxyUrl(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-secondary-foreground focus:border-primary focus:outline-none"
            />
            <span className="text-[11px] text-muted-foreground mt-1 block">
              Supports <code className="text-muted-foreground">http://</code>, <code className="text-muted-foreground">https://</code>, and <code className="text-muted-foreground">socks5://</code> proxies with authentication.
            </span>
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isLoading}
              onClick={() => handleSave(proxyUrl.trim() || null)}
            >
              {isLoading ? 'Saving...' : 'Save Proxy Settings'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
