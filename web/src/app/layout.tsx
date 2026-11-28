import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Devanagari, Space_Grotesk } from 'next/font/google';
import { Header, MobileTabs } from '@/components/Header';
import { AppDataProvider } from '@/lib/app-data';
import { AuthProvider } from '@/lib/auth';
import { APP_NAME } from '@/lib/config';
import { getLang, getT } from '@/lib/i18n/server';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const deva = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-deva', weight: ['400', '500', '600', '700'], display: 'swap' });
const grotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-grotesk', weight: ['500', '600', '700'], display: 'swap' });

export const metadata: Metadata = {
  title: { default: `${APP_NAME}: PG, rooms and flats for students`, template: `%s | ${APP_NAME}` },
  description:
    'Find PGs, hostels, rooms and flats on rent or for sale in Kota, Jaipur, Sikar, Ajmer and Delhi. Every listing checked by our team, no-brokerage options, help from our support team.',
};

export const viewport: Viewport = { themeColor: '#0f766e' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const t = await getT();
  return (
    <html lang={lang} className={`${inter.variable} ${grotesk.variable} ${deva.variable}`}>
      <body className="min-h-screen font-sans">
        <AuthProvider>
          <AppDataProvider initialLang={lang}>
            <Header />
            <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:pb-12">{children}</main>
            <footer className="hidden border-t border-line py-8 text-center text-xs text-muted md:block">
              {t('Never pay anything before visiting the property. Our team never asks for money on a call.')}
            </footer>
            <MobileTabs />
          </AppDataProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
