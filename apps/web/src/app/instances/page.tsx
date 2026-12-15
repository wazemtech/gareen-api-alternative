'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, RefreshCw, ArrowUpRight } from 'lucide-react';
import { useInstances, useCreateInstance } from '../../hooks/use-instances';
import { PageHeader } from '../../components/console/page-header';
import styles from '../../components/console/console.module.css';

export default function InstancesPage() {
  const router = useRouter();
  const { data: instances, isLoading, isError, isFetching, refetch } = useInstances();
  const create = useCreateInstance();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [proxyUrl, setProxyUrl] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const query = search.trim().toLowerCase();
  const visible = instances?.filter(instance => (filter === 'all' || instance.status === filter) && (!query || [instance.name, instance.phoneNumber, instance.id].some(value => value?.toLowerCase().includes(query))));
  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (name.trim().length < 2) { setError('Enter a name with at least 2 characters.'); return; }
    try {
      const instance = await create.mutateAsync({ name: name.trim(), connectionType: 'BAILEYS', webhookUrl: webhookUrl.trim() || undefined, webhookSecret: webhookSecret.trim() || undefined, proxyUrl: proxyUrl.trim() || undefined });
      if (instance) router.push('/instances/' + encodeURIComponent(instance.id));
    } catch { setError('Could not create the instance. Check your settings and gateway connection.'); }
  };

  return <div className={styles.page}>
    <PageHeader title="Instances" description="Connect WhatsApp accounts and manage access for your applications.">
      <button type="button" className={styles.primary} onClick={() => setCreating(true)} aria-expanded={creating} aria-controls="create-instance"><Plus size={15} />Connect account</button>
    </PageHeader>
    {creating && <section id="create-instance" className={styles.section}>
      <h2>Connect a WhatsApp account</h2><p>Give this connection a name. You’ll link WhatsApp on the next screen.</p>
      <form className={styles.form} onSubmit={handleCreate}>
        <label className={styles.field}>Instance name<input autoFocus required minLength={2} maxLength={50} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Support team" disabled={create.isPending} /></label>
        <details><summary className={styles.help}>Advanced connection settings</summary><div className={styles.stack} style={{ marginTop: 16 }}>
          <label className={styles.field}>Webhook URL<input type="url" value={webhookUrl} onChange={event => setWebhookUrl(event.target.value)} placeholder="https://your-app.com/webhooks/whatsapp" /></label>
          <label className={styles.field}>Signing secret<input type="password" minLength={8} autoComplete="new-password" value={webhookSecret} onChange={event => setWebhookSecret(event.target.value)} placeholder="At least 8 characters" /></label>
          <label className={styles.field}>Proxy URL<input type="text" value={proxyUrl} onChange={event => setProxyUrl(event.target.value)} placeholder="http://… or socks5://…" /><small>Leave blank to connect directly.</small></label>
        </div></details>
        {error && <p className={styles.notice} role="alert">{error}</p>}
        <div className={styles.actions}><button className={styles.primary} disabled={create.isPending}>{create.isPending ? 'Creating…' : 'Create instance'}</button><button type="button" className={styles.secondary} disabled={create.isPending} onClick={() => setCreating(false)}>Cancel</button></div>
      </form>
    </section>}
    <div className={styles.toolbar}>
      <input aria-label="Search instances" placeholder="Search by name, phone or instance ID" value={search} onChange={event => setSearch(event.target.value)} />
      <select aria-label="Filter connection status" value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All statuses</option>{['CONNECTED', 'CONNECTING', 'SCAN_QR', 'IDLE', 'DISCONNECTED', 'LOGGED_OUT'].map(status => <option key={status} value={status}>{status.toLowerCase().replaceAll('_', ' ')}</option>)}</select>
      <button type="button" className={styles.secondary} disabled={isFetching} onClick={() => void refetch()}><RefreshCw size={14} />Refresh</button><span>{visible?.length ?? 0} of {instances?.length ?? 0}</span>
    </div>
    {isError && <div className={styles.notice} role="alert">Instances could not be loaded. Check your connection and refresh.</div>}
    <div className={styles.tableWrap}><table><thead><tr><th>Instance</th><th>WhatsApp number</th><th>Status</th><th>Messages</th><th>Webhook</th><th>Details</th></tr></thead><tbody>
      {isLoading ? <tr><td colSpan={6} className={styles.empty}>Loading instances…</td></tr> : !visible?.length ? <tr><td colSpan={6} className={styles.empty}>{isError ? 'Instances are unavailable.' : instances?.length ? 'No instances match your search.' : 'No WhatsApp accounts connected yet. Connect an account to get started.'}</td></tr> : visible.map(instance => <tr key={instance.id}>
        <td><Link href={'/instances/' + encodeURIComponent(instance.id)}><strong>{instance.name}</strong></Link><span className={styles.subtext}>{instance.connectionType === 'META_CLOUD' ? 'Meta Cloud API' : 'Linked device'}</span></td>
        <td>{instance.phoneNumber ? '+' + instance.phoneNumber.replace(/^\+/, '') : 'Not linked'}</td>
        <td><span className={styles.status} data-connected={instance.status === 'CONNECTED'}>{instance.status.toLowerCase().replaceAll('_', ' ')}</span></td>
        <td>{instance._count?.messageLogs?.toLocaleString() ?? '—'}</td><td>{instance.webhookUrl ? 'Configured' : 'Not set'}</td>
        <td><Link href={'/instances/' + encodeURIComponent(instance.id)} aria-label={'Open ' + instance.name} className={styles.copy}>Open <ArrowUpRight size={14} /></Link></td>
      </tr>)}
    </tbody></table></div>
    <p className={styles.help} style={{ marginTop: 16 }}>Each instance has its own connection, settings and message history.</p>
  </div>;
}
