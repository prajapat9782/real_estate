import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { AuthProvider } from '@/lib/auth';
import { APP_NAME } from '@/lib/config';
import './globals.css';

export const metadata: Metadata = {
  title: { default: `${APP_NAME}: PG, rooms and flats for students`, template: `%s | ${APP_NAME}` },
  description:
    'Find PGs, hostels, rooms and flats on rent or for sale in Kota, Jaipur, Sikar, Ajmer and Delhi. Verified listings, no-brokerage options, help from our support team.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <AuthProvider>
          <Header />
          <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
          <footer className="mt-12 border-t border-gray-200 py-6 text-center text-xs text-gray-500">
            Never pay any advance before visiting the property. Report suspicious listings to support.
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
