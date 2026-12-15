'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import styles from './console.module.css';

type Message = { id: string; messageId: string; direction: string; type: string; status: string; createdAt: string };
type Logs = { messages: Message[]; pagination: { total: number; totalPages: number; page: number } };
export function MessageLogs({ instanceId }: { instanceId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching, refetch } = useQuery<Logs>({ queryKey: ['message-logs', instanceId, page], queryFn: async () => (await apiClient.get('/instances/' + encodeURIComponent(instanceId) + '/messages', { params: { page, limit: 20 } })).data.data, enabled: !!instanceId, refetchInterval: 10000 });
  if (!instanceId) return <div className={styles.empty}>Select an instance to view its message history.</div>;
  return <div>
    <div className={styles.toolbar}><span style={{ marginLeft: 0 }}>{data ? data.pagination.total.toLocaleString() + ' messages' : 'Message history'}</span><button type="button" className={styles.secondary} disabled={isFetching} onClick={() => void refetch()}>{isFetching ? 'Refreshing…' : 'Refresh'}</button></div>
    {isError && <div className={styles.notice} role="alert">Message history could not be loaded. Try refreshing.</div>}
    <div className={styles.tableWrap}><table><thead><tr><th>Time</th><th>Message ID</th><th>Direction</th><th>Type</th><th>Status</th></tr></thead><tbody>
      {isLoading ? <tr><td colSpan={5} className={styles.empty}>Loading message history…</td></tr> : !data?.messages.length ? <tr><td colSpan={5} className={styles.empty}>{isError ? 'History is unavailable.' : 'No messages recorded for this instance yet.'}</td></tr> : data.messages.map(message => <tr key={message.id}><td style={{ whiteSpace: 'nowrap' }}>{new Date(message.createdAt).toLocaleString()}</td><td><code>{message.messageId}</code></td><td>{message.direction === 'INBOUND' ? 'Incoming' : 'Outgoing'}</td><td>{message.type.toLowerCase()}</td><td>{message.status.toLowerCase()}</td></tr>)}
    </tbody></table></div>
    <div className={styles.pager}><span>Page {page}{data ? ' of ' + Math.max(1, data.pagination.totalPages) : ''}</span><div className={styles.actions}><button type="button" className={styles.secondary} disabled={page === 1 || isFetching} onClick={() => setPage(value => value - 1)}>Previous</button><button type="button" className={styles.secondary} disabled={!data || page >= data.pagination.totalPages || isFetching} onClick={() => setPage(value => value + 1)}>Next</button></div></div>
  </div>;
}
