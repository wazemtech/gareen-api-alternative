'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Plus } from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { Button } from '../../components/ui/button';
import styles from './api-keys.module.css';

type ApiKey = { id: string; name: string; prefix: string; scopes: string[]; isActive: boolean; expiresAt: string | null; lastUsedAt: string | null; createdAt: string };
const scopes = ['all', 'messages:send', 'messages:read', 'instances:manage', 'webhooks:manage'];
const date = (value: string | null, fallback: string) => value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : fallback;

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState('');
  const [scope, setScope] = useState('all');
  const [expiresInDays, setExpiresInDays] = useState('');
  const [newKey, setNewKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.get<{ data: ApiKey[] }>('/api-keys');
      setKeys(response.data.data);
      setError('');
    } catch {
      setError('Could not load API keys. Check your connection and try again.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) { setError('Enter a name with at least 2 characters.'); return; }
    setBusy(true);
    setError('');
    try {
      const response = await apiClient.post<{ data: { apiKey: string } }>('/api-keys', {
        name: name.trim(), scopes: [scope],
        ...(expiresInDays ? { expiresInDays: Number(expiresInDays) } : {}),
      });
      setNewKey(response.data.data.apiKey);
      setCopied(false);
      setName('');
      setFormOpen(false);
      await load();
    } catch { setError('Could not create the key. Check the name and expiry, then try again.'); }
    finally { setBusy(false); }
  };

  const revoke = async (key: ApiKey) => {
    if (!window.confirm('Revoke "' + key.name + '"? Integrations using this key will lose access.')) return;
    setBusy(true);
    setError('');
    try { await apiClient.delete('/api-keys/' + key.id); await load(); }
    catch { setError('Could not revoke the key. Please try again.'); }
    finally { setBusy(false); }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(newKey); setCopied(true); }
    catch { setError('Could not copy automatically. Select the key and copy it manually.'); }
  };

  return <div className={styles.page}>
    <header className={styles.header}>
      <div><h1>API keys</h1><p>Give your applications access to your WhatsApp accounts.</p></div>
      <Button disabled={busy || !!newKey} onClick={() => setFormOpen(true)} aria-expanded={formOpen} aria-controls="new-key-form"><Plus size={15} className="mr-2" />New key</Button>
    </header>

    {error && <div role="alert" className={styles.notice}>{error}<button type="button" onClick={() => void load()} disabled={loading}>Retry</button></div>}

    {formOpen && <form id="new-key-form" onSubmit={create} className={styles.form}>
      <div className={styles.sectionHeading}><h2>Create an API key</h2><p>Name the application that will use this key.</p></div>
      <div className={styles.fields}>
        <label>Name<input autoFocus required minLength={2} maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Customer support app" /></label>
        <label>Permission<select value={scope} onChange={e => setScope(e.target.value)}>{scopes.map(value => <option key={value} value={value}>{value === 'all' ? 'Full access' : value}</option>)}</select></label>
        <label>Expires after<input type="number" min={1} step={1} value={expiresInDays} onChange={e => setExpiresInDays(e.target.value)} placeholder="Days · leave blank for no expiry" /></label>
      </div>
      <div className={styles.actions}><Button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create key'}</Button><Button type="button" variant="ghost" disabled={busy} onClick={() => setFormOpen(false)}>Cancel</Button></div>
    </form>}

    {newKey && <section className={styles.newKey} aria-label="New API key">
      <h2>Your key is ready</h2><p>Copy it now. The full key is only shown once.</p>
      <div className={styles.secret}><code>{newKey}</code><Button type="button" variant="outline" onClick={() => void copy()}>{copied ? <Check size={14} /> : <Copy size={14} />}<span>{copied ? 'Copied' : 'Copy key'}</span></Button></div>
      <div className={styles.actions}><Button type="button" variant="outline" onClick={() => { setNewKey(''); setCopied(false); }}>Done</Button><span role="status">{copied ? 'Key copied to clipboard.' : ''}</span></div>
    </section>}

    <section aria-label="Your API keys">
      <div className={styles.tableHeading}><h2>Keys <span>{loading ? '…' : keys.length}</span></h2><Link href="/docs">API reference <ArrowUpRight size={14} /></Link></div>
      <div className={styles.tableScroll}>
        <table><thead><tr><th scope="col">Name</th><th scope="col">Permissions</th><th scope="col">Status</th><th scope="col">Last used</th><th scope="col">Expires</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{loading ? <tr><td colSpan={6} className={styles.empty}>Loading keys…</td></tr> : keys.length === 0 ? <tr><td colSpan={6} className={styles.empty}>{error ? 'Keys are currently unavailable.' : 'No API keys yet. Create a key to connect your first application.'}</td></tr> : keys.map(key => {
            const expired = !!key.expiresAt && new Date(key.expiresAt).getTime() <= Date.now();
            return <tr key={key.id}>
              <td><strong>{key.name}</strong><code className={styles.prefix}>{key.prefix}…</code></td>
              <td>{key.scopes.map(permission => <code className={styles.permission} key={permission}>{permission === 'all' ? 'Full access' : permission}</code>)}</td>
              <td><span className={styles.status} data-active={key.isActive && !expired}>{!key.isActive ? 'Revoked' : expired ? 'Expired' : 'Active'}</span></td>
              <td>{date(key.lastUsedAt, 'Never')}</td><td>{date(key.expiresAt, 'No expiry')}</td>
              <td>{key.isActive && <button className={styles.revoke} disabled={busy} onClick={() => void revoke(key)} aria-label={'Revoke ' + key.name}>Revoke</button>}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </section>

    <aside className={styles.integrationNote}><div><h2>Use a key in your application</h2><p>Include it in the request header for the endpoints its permissions allow.</p></div><code>x-api-key: YOUR_API_KEY</code></aside>
  </div>;
}
