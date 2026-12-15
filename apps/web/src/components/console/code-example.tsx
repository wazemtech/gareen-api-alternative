'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Language, requestExample } from '../../lib/playground';
import styles from './console.module.css';

export function CodeExample({ url, verb, body, authentication = 'key' }: { url: string; verb: string; body?: unknown; authentication?: 'key' | 'session' | 'none' }) {
  const [language, setLanguage] = useState<Language>('curl');
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  let code = requestExample(language, url, verb, body);
  if (authentication === 'session') code = code.replace('x-api-key: $GAREEN_API_KEY', 'Authorization: Bearer $GAREEN_JWT').replace('"x-api-key": process.env.GAREEN_API_KEY', '"Authorization": "Bearer " + process.env.GAREEN_JWT').replace('"x-api-key": os.environ["GAREEN_API_KEY"]', '"Authorization": "Bearer " + os.environ["GAREEN_JWT"]');
  if (authentication === 'none') code = code.replace('  --header "x-api-key: $GAREEN_API_KEY"', "  --header 'Accept: application/json'").replace('"x-api-key": process.env.GAREEN_API_KEY', '"Accept": "application/json"').replace('"x-api-key": os.environ["GAREEN_API_KEY"]', '"Accept": "application/json"');
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(code); setError(''); }
    catch { setError('Select the code to copy it manually. Clipboard access was unavailable.'); }
  };
  return <div><div className={styles.codePanel}>
    <div className={styles.codeToolbar}><div className={styles.codeTabs} aria-label="Code language">{(['curl', 'node', 'python'] as const).map(value => <button key={value} type="button" aria-pressed={language === value} onClick={() => setLanguage(value)}>{value === 'curl' ? 'cURL' : value === 'node' ? 'Node.js' : 'Python'}</button>)}</div><button type="button" className={styles.copy} onClick={() => void copy()}>{copied === code ? <Check size={13} /> : <Copy size={13} />}{copied === code ? 'Copied' : 'Copy code'}</button></div>
    <pre><code>{code}</code></pre>
  </div><p className={styles.help} role="status">{error || (copied === code ? 'Example copied. ' : '')}{authentication === 'none' ? 'Provider callbacks may require their own verification headers or token parameters.' : `Set ${authentication === 'session' ? 'GAREEN_JWT' : 'GAREEN_API_KEY'} in your server environment.`}</p></div>;
}
