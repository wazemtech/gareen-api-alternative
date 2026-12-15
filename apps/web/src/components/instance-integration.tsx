'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, CheckCircle2, Copy, KeyRound } from 'lucide-react';
import { apiClient } from '../lib/api-client';
import styles from './session-modal.module.css';

export function InstanceIntegration({ instanceId, phoneNumber, onClose }: {
  instanceId: string; phoneNumber?: string | null; onClose: () => void;
}) {
  const [language, setLanguage] = useState<'node' | 'curl'>('curl');
  const [copied, setCopied] = useState('');
  const [copyError, setCopyError] = useState('');
  const configuredUrl = apiClient.defaults.baseURL || '/api/v1';
  const baseUrl = new URL(configuredUrl, window.location.origin).href.replace(/\/$/, '');
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseUrl).hostname);
  const endpoint = baseUrl + '/instances/' + encodeURIComponent(instanceId);
  const example = language === 'node'
    ? [
      'const response = await fetch(',
      '  ' + JSON.stringify(endpoint) + ',',
      '  { headers: {',
      '    "x-api-key": process.env.GAREEN_API_KEY',
      '  } }',
      ');',
      'if (!response.ok) throw new Error(await response.text());',
      'console.log(await response.json());',
    ].join('\n')
    : ['curl ' + JSON.stringify(endpoint) + ' \\', '  -H "x-api-key: $GAREEN_API_KEY"'].join('\n');
  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setCopyError('');
    } catch {
      setCopied('');
      setCopyError('Clipboard unavailable. Select and copy the value manually.');
    }
  };

  return <div className={styles.integration}>
    <div className={styles.connection}>
      <CheckCircle2 size={19} />
      <div><strong>WhatsApp connected</strong><p>{phoneNumber ? '+' + phoneNumber.replace(/^\+/, '') : 'Your linked WhatsApp account'}</p></div>
      <span className={styles.connectedLabel}>Connected</span>
    </div>

    <div className={styles.sectionHeading}><h3>Integration details</h3><span>REST API</span></div>
    <dl className={styles.fields}>
      {[['Instance ID', instanceId], ['API base URL', baseUrl]].map(([label, value]) => <div key={label} className={styles.field}>
        <div><dt>{label}</dt><dd><code>{value}</code></dd></div>
        <button type="button" aria-label={'Copy ' + label} title={'Copy ' + label} onClick={() => void copy(label, value)} className={styles.iconButton}>{copied === label ? <Check size={16} /> : <Copy size={16} />}</button>
      </div>)}
      <div className={styles.authField}><dt>Authentication</dt><dd><code>x-api-key</code> request header</dd></div>
    </dl>

    <div className={styles.keyHint}><KeyRound size={17} /><p>Create an API key and keep it on your server to connect your app.</p><Link href="/api-keys" onClick={onClose}>API keys <ArrowUpRight size={14} /></Link></div>

    <div className={styles.sectionHeading}><h3>Try your first request</h3><span>Read instance status</span></div>
    <div className={styles.codePanel}>
      <div className={styles.codeToolbar}>
        <div className={styles.codeTabs}><button type="button" aria-pressed={language === 'node'} onClick={() => { setLanguage('node'); setCopied(''); }}>Node.js</button><button type="button" aria-pressed={language === 'curl'} onClick={() => { setLanguage('curl'); setCopied(''); }}>cURL</button></div>
        <button type="button" className={styles.copyButton} onClick={() => void copy('Example', example)}>{copied === 'Example' ? <Check size={13} /> : <Copy size={13} />}{copied === 'Example' ? 'Copied' : 'Copy'}</button>
      </div>
      <pre><code>{example}</code></pre>
    </div>
    <p className={styles.help}>Set <code>GAREEN_API_KEY</code> in your server environment. This request needs the <code>instances:manage</code> permission.</p>
    {isLocal && <p className={styles.help}>This URL works on this computer. For remote integrations, deploy the gateway with a public HTTPS URL.</p>}
    <div className={styles.resources}><Link href="/docs" onClick={onClose}>API documentation <ArrowUpRight size={13} /></Link><Link href="/webhooks" onClick={onClose}>Set up webhooks <ArrowUpRight size={13} /></Link></div>
    <span role="status" className={styles.srOnly}>{copied ? copied + ' copied to clipboard.' : ''}</span>
    {copyError && <p role="alert" className={styles.help}>{copyError}</p>}
  </div>;
}
