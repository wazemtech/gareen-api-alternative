'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, ArrowRight, Braces, Check, KeyRound, ListFilter, MessageCircle, Plus, Webhook, Smartphone, Activity } from 'lucide-react';
import { apiClient } from '../lib/api-client';
import { useInstances } from '../hooks/use-instances';
import styles from './dashboard.module.css';

interface AnalyticsPayload {
  totalMessages: number; sentMessages: number; failedMessages: number;
  inboundMessages: number; outboundMessages: number; deliveryRate: number;
  queueMetrics: { waiting: number; active: number; completed: number; failed: number };
}

const shortcuts = [
  { href: '/playground', label: 'API playground', description: 'Build requests and inspect live responses.', Icon: Braces },
  { href: '/api-keys', label: 'API keys', description: 'Manage access for your applications.', Icon: KeyRound },
  { href: '/webhooks', label: 'Webhooks', description: 'Connect incoming events to your apps.', Icon: Webhook },
  { href: '/logs', label: 'Message logs', description: 'Inspect message status and activity.', Icon: ListFilter },
];
const number = (value?: number) => value == null ? '—' : value.toLocaleString();

export default function DashboardPage() {
  const { data: instances, isLoading: loadingInstances, isError: instanceError } = useInstances();
  const { data: analytics, isError: analyticsError } = useQuery<AnalyticsPayload>({
    queryKey: ['analytics'],
    queryFn: async () => (await apiClient.get('/analytics')).data.data,
    refetchInterval: 5000,
  });
  const connected = instances?.filter(instance => instance.status === 'CONNECTED').length;
  const metrics = [
    { label: 'Messages processed', value: number(analytics?.totalMessages), detail: 'All message activity', Icon: MessageCircle },
    { label: 'Delivery rate', value: analytics ? analytics.deliveryRate + '%' : '—', detail: analytics ? number(analytics.sentMessages) + ' delivered' : 'Waiting for data', Icon: Check },
    { label: 'Connected accounts', value: number(connected), detail: instances ? instances.length + ' total instances' : 'Waiting for data', Icon: Smartphone },
    { label: 'Messages in queue', value: number(analytics?.queueMetrics?.waiting), detail: analytics?.queueMetrics ? analytics.queueMetrics.active + ' currently processing' : 'Waiting for data', Icon: Activity },
  ];
  return <div className={styles.dashboard}>
    <div className={styles.breadcrumb}>Workspace <span>/</span> Overview</div>
    <header className={styles.heading}>
      <div><h1>Overview</h1><p>Manage your WhatsApp connections and API integrations.</p></div>
      <Link href="/playground" className={styles.primaryButton}>Open API playground <ArrowUpRight size={16} /></Link>
    </header>

    {analyticsError && <div role="alert" className={styles.notice}>Analytics are unavailable. Retrying automatically.</div>}
    <section className={styles.metrics} aria-label="Messaging overview">
      {metrics.map(({ label, value, detail, Icon }) => <article key={label} className={styles.metric}>
        <div className={styles.metricLabel}>{label}<Icon size={16} /></div>
        <div className={styles.metricValue}>{value}</div><p>{detail}</p>
      </article>)}
    </section>

    <div className={styles.mainGrid}>
      <section className={styles.panel}>
        <div className={styles.sectionHeader}><div><h2>WhatsApp accounts</h2><p>Connections that power your workspace.</p></div><Link href="/instances" className={styles.textLink}>Manage <ArrowUpRight size={14} /></Link></div>
        {loadingInstances ? <p className={styles.empty}>Loading your accounts…</p> : instanceError ? <p role="alert" className={styles.empty}>Accounts could not be loaded. Check your connection.</p> : !instances?.length ? <div className={styles.empty}><Smartphone size={28} /><h3>Connect your first account</h3><p>Link WhatsApp to start sending and receiving messages.</p><Link href="/instances" className={styles.secondaryButton}><Plus size={15} /> Connect account</Link></div> :
          <div className={styles.accounts}>
            {instances.slice(0, 5).map(instance => <div className={styles.account} key={instance.id}>
              <div className={styles.accountIcon}><Smartphone size={20} /></div>
              <div className={styles.accountInfo}><h3><Link href={'/instances/' + encodeURIComponent(instance.id)}>{instance.name}</Link></h3><p>{instance.phoneNumber ? '+' + instance.phoneNumber.replace(/^\+/, '') : 'No phone linked'}</p></div>
              <span className={instance.status === 'CONNECTED' ? styles.connected : styles.status}><span />{instance.status.toLowerCase().replaceAll('_', ' ')}</span>
              <Link href={'/instances/' + encodeURIComponent(instance.id)} aria-label={'Manage ' + instance.name} className={styles.iconLink}><ArrowUpRight size={17} /></Link>
            </div>)}
          </div>}
        <div className={styles.sectionFooter}><span>{instances ? instances.length + ' accounts in this workspace' : 'Your connected accounts'}</span><Link href="/instances"><Plus size={14} /> Connect account</Link></div>
      </section>

      <section className={styles.trafficPanel}>
        <div className={styles.sectionHeader}><div><h2>Message activity</h2><p>All-time traffic across your accounts.</p></div></div>
        <div className={styles.trafficRow}><span><ArrowDownLeft size={17} /> Incoming</span><strong>{number(analytics?.inboundMessages)}</strong></div>
        <div className={styles.trafficRow}><span><ArrowUpRight size={17} /> Outgoing</span><strong>{number(analytics?.outboundMessages)}</strong></div>
        <div className={styles.trafficRow}><span><Activity size={17} /> Failed messages</span><strong>{number(analytics?.failedMessages)}</strong></div>
        <Link href="/chat" className={styles.trafficLink}>View conversations <ArrowRight size={15} /></Link>
      </section>
    </div>

    <section>
      <div className={styles.toolsHeading}><h2>Developer tools</h2></div>
      <div className={styles.shortcuts}>{shortcuts.map(({ href, label, description, Icon }) => <Link key={href} href={href} className={styles.shortcut}><div className={styles.shortcutIcon}><Icon size={19} /></div><div><h3>{label}</h3><p>{description}</p></div><ArrowUpRight size={16} /></Link>)}</div>
    </section>
    <div className={styles.bottomNote}>Data refreshes automatically</div>
  </div>;
}
