import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './stitch.css';
import { Providers } from '@/components/Providers';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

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
    <html lang="en-AU" className={`${spaceGrotesk.variable} ${inter.variable} ${plexMono.variable}`}>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500&family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>
          <Header />
          <main>{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
