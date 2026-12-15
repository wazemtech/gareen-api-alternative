'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, Check, Copy } from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { apiBaseUrl } from '../lib/playground';
import { InstanceItem, useDeliverySettings, useDeleteInstance, useRestartInstance } from '../hooks/use-instances';
import { QrModal } from './qr-modal';
import { ProxyModal } from './proxy-modal';
import { CallSettingsModal } from './call-settings-modal';
import { PageHeader } from './console/page-header';
import { CodeExample } from './console/code-example';
import { MessageLogs } from './console/message-logs';
import styles from './console/console.module.css';

const tabs = [['overview', 'Connection'], ['api', 'API access'], ['webhooks', 'Webhooks'], ['activity', 'Activity'], ['settings', 'Settings']];
const errorMessage = (error: unknown) => { const value = error as { response?: { data?: { error?: { message?: string } } } }; return value?.response?.data?.error?.message || 'The change could not be saved. Please try again.'; };

export function InstanceDetail({ instanceId, tab: requestedTab }: { instanceId: string; tab: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: instance, isLoading, isError, refetch } = useQuery<InstanceItem>({ queryKey: ['instances', instanceId], queryFn: async () => (await apiClient.get('/instances/' + encodeURIComponent(instanceId))).data.data, refetchInterval: 10000 });
  const [qrOpen, setQrOpen] = useState(false);
  const [proxyOpen, setProxyOpen] = useState(false);
  const [callsOpen, setCallsOpen] = useState(false);
  const [baseUrl, setBaseUrl] = useState('');
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const restart = useRestartInstance(), remove = useDeleteInstance(), delivery = useDeliverySettings();
  useEffect(() => { setBaseUrl(apiBaseUrl(apiClient.defaults.baseURL || '/api/v1', window.location.origin)); }, []);
  const tab = tabs.some(([id]) => id === requestedTab) ? requestedTab : 'overview';
  const root = '/instances/' + encodeURIComponent(instanceId);
  const playground = '/playground?instance=' + encodeURIComponent(instanceId);
  const refresh = async () => { await queryClient.invalidateQueries({ queryKey: ['instances'] }); };
  const copy = async (label: string, value: string) => { try { await navigator.clipboard.writeText(value); setFeedback(label + ' copied.'); setActionError(''); } catch { setActionError('Clipboard unavailable. Select and copy the value manually.'); } };
  const restartSession = async () => {
    if (!window.confirm('Restart this WhatsApp connection? It will briefly disconnect.')) return;
    setActionError(''); try { await restart.mutateAsync(instanceId); setFeedback('Restart requested. The connection status will update here.'); } catch (error) { setActionError(errorMessage(error)); }
  };
  const deleteInstance = async () => {
    if (!window.confirm('Delete "' + instance?.name + '" and its stored session? This cannot be undone.')) return;
    setActionError(''); try { await remove.mutateAsync(instanceId); router.push('/instances'); } catch (error) { setActionError(errorMessage(error)); }
  };
  if (isLoading) return <div className={styles.page}><div className={styles.empty}>Loading instance…</div></div>;
  if (!instance || isError) return <div className={styles.page}><div className={styles.notice} role="alert">This instance could not be loaded. It may have been removed or your connection may be unavailable.</div><div className={styles.actions}><button className={styles.secondary} onClick={() => void refetch()}>Try again</button><Link href="/instances" className={styles.secondary}>Back to instances</Link></div></div>;
  const connected = instance.status === 'CONNECTED';
  const linkedDevice = instance.connectionType !== 'META_CLOUD';

  return <div className={styles.page}>
    <div className={styles.breadcrumb}><ArrowLeft size={13} /><Link href="/instances">Instances</Link><span>/</span><span>{instance.name}</span></div>
    <PageHeader title={instance.name} description={instance.phoneNumber ? '+' + instance.phoneNumber.replace(/^\+/, '') : 'No WhatsApp number linked yet.'}>
      <span className={styles.status} data-connected={connected}>{instance.status.toLowerCase().replaceAll('_', ' ')}</span>
      {linkedDevice && !connected ? <button className={styles.primary} onClick={() => setQrOpen(true)}>Link WhatsApp</button> : <Link href={playground} className={styles.primary}>Open playground <ArrowUpRight size={14} /></Link>}
    </PageHeader>
    <nav className={styles.tabs} aria-label="Instance sections">{tabs.map(([id, title]) => <Link href={root + '?tab=' + id} key={id} aria-current={tab === id ? 'page' : undefined}>{title}</Link>)}</nav>
    {actionError && <div role="alert" className={styles.notice}>{actionError}</div>}
    {feedback && <p role="status" className={styles.help} style={{ marginBottom: 20 }}>{feedback}</p>}

    {tab === 'overview' && <div className={styles.split}>
      <section><div className={styles.section}><h2>Connection details</h2><p>{connected ? 'This account is connected to the gateway.' : 'Link or reconnect this account to send and receive messages.'}</p>
        <dl className={styles.facts}>
          <div><dt>Connection type</dt><dd>{linkedDevice ? 'WhatsApp linked device' : 'Meta Cloud API'}</dd></div>
          <div><dt>Messages recorded</dt><dd>{instance._count?.messageLogs?.toLocaleString() ?? '—'}</dd></div>
          <div><dt>Webhook</dt><dd>{instance.webhookUrl ? 'Configured' : 'Not configured'}</dd></div>
          <div><dt>Created</dt><dd>{new Date(instance.createdAt).toLocaleDateString()}</dd></div>
          <div><dt>Network route</dt><dd>{instance.proxyUrl ? 'Custom proxy' : 'Direct'}</dd></div>
          <div><dt>Delivery receipts</dt><dd>{instance.holdDeliveryUntilReply ? 'Held until reply' : 'Automatic'}</dd></div>
        </dl>
      </div><div className={styles.actions}><Link href={root + '?tab=api'} className={styles.secondary}>Integration details</Link><Link href={root + '?tab=activity'} className={styles.secondary}>View message logs</Link></div></section>
      <section><div className={styles.section}><h2>Connect your application</h2><p>Set up access, try a request, then receive events in your software.</p></div><ol className={styles.steps}>
        <li><span className={styles.stepNumber}>1</span><div><h3>Create an API key</h3><p>Choose the permissions your application needs.</p><Link href="/api-keys">Manage API keys</Link></div></li>
        <li><span className={styles.stepNumber}>2</span><div><h3>Make your first request</h3><p>Read this instance’s status and copy the example into your application.</p><Link href={playground}>Open API playground</Link></div></li>
        <li><span className={styles.stepNumber}>3</span><div><h3>Receive webhook events</h3><p>Add an endpoint for incoming messages and connection updates.</p><Link href={root + '?tab=webhooks'}>Configure webhooks</Link></div></li>
      </ol></section>
    </div>}

    {tab === 'api' && <div className={styles.split}><section>
      <div className={styles.section}><h2>Integration details</h2><p>Use this instance ID in requests authenticated with your API key.</p><dl className={styles.facts} style={{ gridTemplateColumns: '1fr' }}>{[['Instance ID', instance.id], ['API base URL', baseUrl]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={styles.actions}><code className={styles.mono} style={{ flex: 1 }}>{value}</code><button type="button" className={styles.copy} aria-label={'Copy ' + label} onClick={() => void copy(label, value)}><Copy size={14} /></button></dd></div>)}<div><dt>Authentication header</dt><dd><code>x-api-key: YOUR_API_KEY</code></dd></div></dl></div>
      <div className={styles.actions}><Link href="/api-keys" className={styles.primary}>Manage API keys</Link><Link href={playground} className={styles.secondary}>Try request</Link></div>
      {baseUrl && ['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseUrl).hostname) && <p className={styles.help} style={{ marginTop: 20 }}>This API URL is local to this computer. Remote applications need a publicly reachable gateway URL.</p>}
    </section><section><div className={styles.section}><h2>Read instance status</h2><p>Requires an API key with <code>instances:manage</code> permission.</p></div><CodeExample url={baseUrl + root} verb="GET" /></section></div>}

    {tab === 'webhooks' && <WebhookSettings instance={instance} onSaved={refresh} />}
    {tab === 'activity' && <MessageLogs key={instance.id} instanceId={instance.id} />}
    {tab === 'settings' && <>
      <RenameInstance instance={instance} onSaved={refresh} />
      {linkedDevice && <section className={styles.section}><h2>WhatsApp behavior</h2><div className={styles.settingRow}><div><h3>Single tick until reply · Experimental</h3><p>Holds delivery receipts for direct messages until you reply. Other linked devices must stay offline. Turning this off releases pending receipts when connected.</p></div><input type="checkbox" role="switch" aria-label="Single tick until reply" checked={!!instance.holdDeliveryUntilReply} disabled={delivery.isPending} onChange={event => delivery.mutate({ id: instanceId, enabled: event.target.checked })} /></div>{delivery.isError && <p className={styles.notice} role="alert">Could not update delivery settings.</p>}
        <div className={styles.settingRow}><div><h3>Incoming calls</h3><p>Configure call handling and automatic replies.</p></div><button className={styles.secondary} onClick={() => setCallsOpen(true)}>Call settings</button></div>
        <div className={styles.settingRow}><div><h3>Network route</h3><p>{instance.proxyUrl ? 'This instance uses a custom proxy.' : 'This instance connects directly from the gateway.'}</p></div><button className={styles.secondary} onClick={() => setProxyOpen(true)}>Proxy settings</button></div>
      </section>}
      <section className={styles.section}><h2>Session management</h2>{linkedDevice && <div className={styles.settingRow}><div><h3>Restart connection</h3><p>Reconnect this instance using its saved WhatsApp session.</p></div><button className={styles.secondary} disabled={restart.isPending} onClick={() => void restartSession()}>{restart.isPending ? 'Restarting…' : 'Restart connection'}</button></div>}
        <div className={styles.settingRow}><div><h3>Delete instance</h3><p>Remove this instance and its stored session. This cannot be undone.</p></div><button className={styles.secondary} disabled={remove.isPending} onClick={() => void deleteInstance()}>{remove.isPending ? 'Deleting…' : 'Delete instance'}</button></div>
      </section>
    </>}
    {qrOpen && <QrModal isOpen instanceId={instance.id} instanceName={instance.name} initialStatus={instance.status} initialQr={instance.qrCode} initialPhoneNumber={instance.phoneNumber} onClose={() => { setQrOpen(false); void refresh(); }} />}
    {proxyOpen && <ProxyModal isOpen instanceId={instance.id} instanceName={instance.name} initialProxyUrl={instance.proxyUrl} onClose={() => { setProxyOpen(false); void refresh(); }} />}
    {callsOpen && <CallSettingsModal isOpen instanceId={instance.id} instanceName={instance.name} onClose={() => setCallsOpen(false)} />}
  </div>;
}

function RenameInstance({ instance, onSaved }: { instance: InstanceItem; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(instance.name), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const save = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setMessage(''); try { await apiClient.patch('/instances/' + instance.id, { name: name.trim() }); await onSaved(); setMessage('Name updated.'); } catch (error) { setMessage(errorMessage(error)); } finally { setBusy(false); } };
  return <section className={styles.section}><h2>General</h2><form className={styles.form} onSubmit={save}><label className={styles.field}>Instance name<input required minLength={2} maxLength={50} value={name} onChange={event => setName(event.target.value)} /></label><div className={styles.actions}><button className={styles.primary} disabled={busy || name.trim() === instance.name || name.trim().length < 2}>{busy ? 'Saving…' : 'Save name'}</button><span role="status" className={styles.help}>{message}</span></div></form></section>;
}

function WebhookSettings({ instance, onSaved }: { instance: InstanceItem; onSaved: () => Promise<void> }) {
  const [url, setUrl] = useState(instance.webhookUrl || ''), [secret, setSecret] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const save = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setMessage(''); try { await apiClient.patch('/instances/' + instance.id, { webhookUrl: url.trim(), ...(secret.trim() ? { webhookSecret: secret.trim() } : {}) }); setSecret(''); await onSaved(); setMessage('Webhook settings saved.'); } catch (error) { setMessage(errorMessage(error)); } finally { setBusy(false); } };
  return <div className={styles.split}><section><div className={styles.section}><h2>Webhook endpoint</h2><p>Receive incoming messages and connection events in your application.</p></div><form className={styles.form} onSubmit={save}>
    <label className={styles.field}>Destination URL<input type="url" value={url} onChange={event => setUrl(event.target.value)} placeholder="https://your-app.com/webhooks/whatsapp" /><small>Leave blank and save to disable webhook delivery.</small></label>
    <label className={styles.field}>Signing secret<input type="password" minLength={8} autoComplete="new-password" value={secret} onChange={event => setSecret(event.target.value)} placeholder={instance.webhookSecret ? 'Secret configured · enter a replacement' : 'At least 8 characters'} /><small>Leave blank to keep the current secret. Used to sign the X-Gareen-Signature header.</small></label>
    <div className={styles.actions}><button className={styles.primary} disabled={busy}>{busy ? 'Saving…' : 'Save webhook'}</button><Link href={'/playground?instance=' + encodeURIComponent(instance.id)} className={styles.secondary}>Open playground</Link></div><p role="status" className={styles.help}>{message}</p>
  </form></section><section><div className={styles.section}><h2>Delivery history</h2><p>Inspect attempts and test your configured endpoint from the webhook console.</p><Link href={'/webhooks?instance=' + encodeURIComponent(instance.id)} className={styles.secondary}>Open webhook console <ArrowUpRight size={14} /></Link></div><h2 style={{ fontSize: 14 }}>Verify incoming requests</h2><p className={styles.help}>Validate the signature using the same secret before processing an event.</p><Link href="/docs" className={styles.inlineLink}>Webhook documentation</Link></section></div>;
}
