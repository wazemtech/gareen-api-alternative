import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WhatsApp Web",
  description: "WhatsApp Web - Simple. Reliable. Private.",
  icons: {
    icon: "/whatsapp-icon.webp",
    shortcut: "/whatsapp-icon.webp",
    apple: "/whatsapp-icon.webp",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html id="whatsapp-web" lang="en" dir="ltr" className="__fb-dark-mode dark h-full">
      <head>
        {/* Official WhatsApp Web Compiled StyleX Stylesheet */}
        <link rel="stylesheet" href="/css/0_WMO72dQ_0zrKkmsA6qiUsNOB_OY8k1KqH.css" />
        <link rel="stylesheet" href="/css/1_Kv0xmFJb-Q9.css" />
        <link rel="stylesheet" href="/css/2_tptoyP4xDeT.css" />
        <link rel="stylesheet" href="/css/3_ONMKn3YhINq.css" />
        <link rel="stylesheet" href="/css/4_U49pVNahkCk.css" />
        <link rel="stylesheet" href="/css/5_QsQAKDHo5Om.css" />
        <link rel="stylesheet" href="/css/6_fgQe914iiBf.css" />
        <link rel="stylesheet" href="/css/7_YxvhVPeL868.css" />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              :root, .__fb-dark-mode {
                --navbar-width: 64px;
                --WDS-surface-emphasized: #F7F5F3;
                --WDS-background-default: #202c33;
                --WDS-content-action-default: #e9edef;
                --WDS-content-deemphasized: #aebac1;
                --WDS-persistent-always-branded: #00a884;
                --xm343uc: 200;
                --xkyfeqk: 12px;
                --x1lh8xxe: 9999px;
                --x190aigg: 2px;
                --splashscreen-primary-title: #F7F8FA;
                --splashscreen-progress-background: #233138;
                --splashscreen-progress-primary: #00c298;
                --splashscreen-secondary-lighter: #8D9599;
                --splashscreen-startup-background: #0A1014;
                --splashscreen-startup-background-rgb: 10, 16, 20;
                --splashscreen-startup-background-plain: #161717;
                --splashscreen-startup-content-deemphasized: rgba(255, 255, 255, .6);
                --splashscreen-startup-icon: #676f73;
              }
              .x1h3rtpe {
                background-color: #F7F5F3 !important;
              }
              body {
                margin: 0;
                padding: 0;
                background-color: #0c1317;
                color: #e9edef;
                font-family: Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
                overflow: hidden !important;
              }
              html, body {
                height: 100% !important;
                width: 100% !important;
                max-height: 100vh !important;
                max-width: 100vw !important;
                overflow: hidden !important;
                margin: 0 !important;
                padding: 0 !important;
                position: fixed !important;
                inset: 0 !important;
              }
            `,
          }}
        />
      </head>
      <body className="h-full w-full overflow-hidden bg-[#0c1317] text-[#e9edef] antialiased">
        {children}
      </body>
    </html>
  );
}
