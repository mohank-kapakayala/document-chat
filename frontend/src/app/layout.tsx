import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { COMMON_LABELS, PAGE_TITLES } from '@/constants';
import { AppProviders } from '@/providers/AppProviders';
import '@/styles/globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: COMMON_LABELS.appName, template: PAGE_TITLES.titleTemplate },
  description: COMMON_LABELS.appDescription,
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="h-full font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
