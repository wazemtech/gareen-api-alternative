'use client';
import React, { useState } from 'react';

const formatJid = (jid: string | null) => {
  if (!jid) return '-';
  const clean = jid.replace(/@(?:s\.whatsapp\.net|lid|c\.us|g\.us|newsletter)/, '');
  if (/^\d{10,15}$/.test(clean)) {
    return clean.startsWith('92') && clean.length === 12
      ? `+92 ${clean.slice(2, 5)} ${clean.slice(5)}`
      : clean.startsWith('91') && clean.length === 12
      ? `+91 ${clean.slice(2, 7)} ${clean.slice(7)}`
      : clean.startsWith('0') && clean.length === 11
      ? `+92 ${clean.slice(1, 4)} ${clean.slice(4)}`
      : `+${clean}`;
  }
  return jid;
};

export default function ChatLogs({ rows }: { rows: any[] }) {
  const [query, setQuery] = useState('');
  return (
    <div className="flex-1 min-h-0 overflow-auto rounded border border-border">
      <div className="p-3 flex items-center justify-between">
        <span className="font-medium text-foreground">PostgreSQL Message Logs · {rows.length} loaded</span>
        <input
          aria-label="Search message logs"
          placeholder="Search logs by phone, content, ID..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="bg-background rounded p-2 text-sm text-foreground outline-none border border-border focus:border-primary"
        />
      </div>
      <table className="w-full text-xs text-left">
        <thead className="bg-background sticky top-0">
          <tr>
            {['Time', 'Chat / Mobile No.', 'Direction', 'Type', 'Content', 'Status', 'Message ID', 'Error'].map((x) => (
              <th key={x} className="p-3">
                {x}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            .filter((r) => JSON.stringify(r).toLowerCase().includes(query.toLowerCase()))
            .map((row) => {
              const rawChat = row.direction === 'INBOUND' ? row.fromJid : row.toJid;
              return (
                <tr key={row.id} className="border-t border-border hover:bg-background">
                  <td className="p-3 whitespace-nowrap text-muted-foreground">{new Date(row.createdAt).toLocaleString()}</td>
                  <td className="p-3 font-mono font-medium text-secondary-foreground">{formatJid(rawChat)}</td>
                  <td className="p-3">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        row.direction === 'INBOUND'
                          ? 'bg-primary/5 text-foreground border border-primary/40'
                          : 'bg-primary/5 text-foreground border border-primary/40'
                      }`}
                    >
                      {row.direction}
                    </span>
                  </td>
                  <td className="p-3 text-foreground">{row.type}</td>
                  <td className="p-3 max-w-sm break-words whitespace-pre-wrap text-foreground">{row.content}</td>
                  <td className="p-3">
                    <span
                      className={`text-[11px] font-medium ${
                        row.status === 'READ'
                          ? 'text-secondary-foreground'
                          : row.status === 'DELIVERED'
                          ? 'text-secondary-foreground'
                          : row.status === 'SENT'
                          ? 'text-muted-foreground'
                          : 'text-secondary-foreground'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-[10px] text-muted-foreground">{row.messageId}</td>
                  <td className="p-3 text-primary">{row.errorMessage || '-'}</td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}
