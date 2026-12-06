import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './stitch.css';
import { Providers } from '@/components/Providers';

// Self-hosted (latin subset from Google Fonts) — next/font/google downloads fonts at
// build time and intermittently failed Railway builds when that download failed.
// Space Grotesk and Inter are variable fonts, so one file covers every weight.
const spaceGrotesk = localFont({
  src: './fonts/SpaceGrotesk-latin.woff2',
  weight: '500 700',
  variable: '--ff-display',
});

const inter = localFont({
  src: './fonts/Inter-latin.woff2',
  weight: '400 700',
  variable: '--ff-body',
});

// Public-site headings (LogiQ-On Tech redesign). Loaded here so the logo renders the same in the dashboard.
const plusJakarta = localFont({
  src: './fonts/PlusJakartaSans-latin.woff2',
  weight: '200 800',
  variable: '--ff-heading',
});

const plexMono = localFont({
  src: [
    { path: './fonts/IBMPlexMono-500-latin.woff2', weight: '500' },
    { path: './fonts/IBMPlexMono-600-latin.woff2', weight: '600' },
  ],
  variable: '--ff-mono',
});

export const metadata: Metadata = {
  title: {
    default: 'LogiQ-On Tech — Supply Chain, Warehouse & Retail Technology',
    template: '%s — LogiQ-On Tech',
  },
  description: "Bespoke barcode, RFID, wireless, and digital signage technology for warehouses, retail, and logistics operations across Australia.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-AU" className={`${spaceGrotesk.variable} ${inter.variable} ${plexMono.variable} ${plusJakarta.variable}`}>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
