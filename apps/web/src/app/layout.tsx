import type { Metadata } from 'next';
import './globals.css';
import './console.css';
import { Providers } from './providers';
import { AppShell } from '../components/app-shell';

export const metadata: Metadata = {
  title: 'Gareen Engine · Console',
  description:
    'Manage WhatsApp accounts, API access and messaging integrations.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light" style={{ colorScheme: 'only light' }} suppressHydrationWarning>
      <body className="bg-background text-foreground antialiased selection:bg-primary/20 selection:text-foreground" suppressHydrationWarning>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
