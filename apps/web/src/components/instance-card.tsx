'use client';

import React, { useState } from 'react';
import { InstanceItem, useDeleteInstance, useRestartInstance, useDeliverySettings } from '../hooks/use-instances';
import { Card, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { QrModal } from './qr-modal';
import { ProxyModal } from './proxy-modal';
import { CallSettingsModal } from './call-settings-modal';
import styles from './instance-card.module.css';
import {
  Smartphone,
  QrCode,
  RotateCw,
  Trash2,
  Send,
  Radio,
  Shield,
  Globe,
  PhoneOff,
} from 'lucide-react';

interface InstanceCardProps {
  instance: InstanceItem;
}

export function InstanceCard({ instance }: InstanceCardProps) {
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [isProxyOpen, setIsProxyOpen] = useState(false);
  const [isCallSettingsOpen, setIsCallSettingsOpen] = useState(false);
  const deliverySettings = useDeliverySettings();
  const restartMutation = useRestartInstance();
  const deleteMutation = useDeleteInstance();

  const isConnected = instance.status === 'CONNECTED';

  return (
    <>
      <Card className={styles.card}>
        <CardContent className="flex flex-col gap-4 p-5">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#1f3d2b] bg-[#1f3d2b] text-muted-foreground">
                <Smartphone className="h-5 w-5 text-secondary-foreground" />
              </div>
              <div className="min-w-0">
                <h4 className="truncate font-semibold text-foreground text-base leading-tight">
                  {instance.name}
                </h4>
                <p className="break-all text-xs text-muted-foreground mt-1">
                  {instance.phoneNumber ? `+${instance.phoneNumber}` : 'No phone linked'}
                  {instance.pushName ? ` • ${instance.pushName}` : ''}
                </p>
              </div>
            </div>

            <Badge className={styles.status}
              variant={
                isConnected
                  ? 'success'
                  : instance.status === 'SCAN_QR'
                  ? 'warning'
                  : 'secondary'
              }
            >
              <span className="flex items-center space-x-1">
                <Radio className={`h-3 w-3 ${isConnected ? 'animate-pulse text-secondary-foreground' : ''}`} />
                <span>{instance.status}</span>
              </span>
            </Badge>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-[#1f3d2b] pt-4 text-xs">
            <div className="min-w-0">
              <span className="block text-muted-foreground">Messages</span>
              <span className="mt-1 block font-semibold text-foreground">
                {instance._count?.messageLogs || 0}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-muted-foreground">Webhook</span>
              <span className="mt-1 block font-semibold text-foreground">
                {instance.webhookUrl ? 'Active' : 'None'}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-muted-foreground">Route</span>
              <span className="mt-1 block font-semibold text-foreground">
                {instance.proxyUrl ? 'Proxy' : 'Direct'}
              </span>
            </div>
          </div>

          {instance.connectionType !== 'META_CLOUD' && (
            <div className="rounded-xl border border-[#1f3d2b] bg-[#1f3d2b]/30 p-4">
              <label className="flex items-center justify-between gap-3 text-sm text-foreground">
                <span className="font-medium">Single tick until reply <span className="mt-1 block text-xs font-normal text-[#8b5cf6]">Experimental</span></span>
                <input type="checkbox" role="switch" aria-label="Single tick until reply"
                  checked={!!instance.holdDeliveryUntilReply} disabled={deliverySettings.isPending}
                  onChange={event => deliverySettings.mutate({ id: instance.id, enabled: event.target.checked })}
                  className="h-4 w-4 shrink-0 accent-[#8b5cf6]" />
              </label>
              <details className="mt-2 text-xs leading-relaxed text-muted-foreground">
                <summary className="cursor-pointer">How it works</summary>
                <p className="mt-2">Receive direct messages here. Delivery ticks are released when you reply. Keep your phone and other linked devices offline. Groups are excluded.</p>
                <p className="mt-2">Turning off releases pending receipts when connected.</p>
              </details>
              {deliverySettings.isError && <p role="alert" className="mt-2 text-xs text-primary">Could not save setting. Try again.</p>}
            </div>
          )}
          <div className="grid grid-cols-4 gap-2 border-t border-[#1f3d2b] pt-3 [&>button]:w-full">
            <Button
              variant={isConnected ? 'outline' : 'default'}
              size="sm"
              onClick={() => setIsQrOpen(true)}
              className="col-span-4 flex items-center justify-center gap-1.5"
            >
              <QrCode className="h-4 w-4" />
              <span>{isConnected ? 'Session Info' : 'Link Device (QR / Code)'}</span>
            </Button>

            <Button
              variant="outline"
              size="icon"
              title="Proxy Settings"
              onClick={() => setIsProxyOpen(true)}
              className={instance.proxyUrl ? 'text-primary border-primary/30' : 'text-muted-foreground'}
            >
              <Shield className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="icon"
              title="Call Suppression Settings"
              onClick={() => setIsCallSettingsOpen(true)}
              className="text-primary hover:text-primary hover:border-primary/40"
            >
              <PhoneOff className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="icon"
              title="Restart session"
              disabled={restartMutation.isPending}
              onClick={() => restartMutation.mutate(instance.id)}
            >
              <RotateCw className={`h-4 w-4 ${restartMutation.isPending ? 'animate-spin' : ''}`} />
            </Button>

            <Button
              variant="outline"
              size="icon"
              title="Delete instance"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (confirm(`Delete instance "${instance.name}"?`)) {
                  deleteMutation.mutate(instance.id);
                }
              }}
              className="text-primary hover:text-foreground hover:border-primary/50"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <QrModal
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        instanceId={instance.id}
        instanceName={instance.name}
        initialStatus={instance.status}
        initialQr={instance.qrCode}
        initialPhoneNumber={instance.phoneNumber}
      />

      <ProxyModal
        isOpen={isProxyOpen}
        onClose={() => setIsProxyOpen(false)}
        instanceId={instance.id}
        instanceName={instance.name}
        initialProxyUrl={instance.proxyUrl}
      />

      <CallSettingsModal
        isOpen={isCallSettingsOpen}
        onClose={() => setIsCallSettingsOpen(false)}
        instanceId={instance.id}
        instanceName={instance.name}
      />
    </>
  );
}
