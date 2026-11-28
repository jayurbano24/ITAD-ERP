import type { Metadata, Viewport } from 'next'
import { Outfit, JetBrains_Mono } from 'next/font/google'
import AppProviders from './providers/AppProviders'
import './globals.css'

const isDev = process.env.NODE_ENV === 'development'

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'ITAD ERP Guatemala | Sistema de Gestión de Activos',
  description: 'Sistema ERP para gestión de activos ITAD y reciclaje electrónico. Cumplimiento norma R2v3.',
  keywords: ['ITAD', 'ERP', 'Guatemala', 'Reciclaje', 'Activos', 'R2v3'],
  authors: [{ name: 'ITAD Guatemala' }],
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {isDev ? (
          // eslint-disable-next-line @next/next/no-sync-scripts
          <script src="/dev-chunk-recovery.js" />
        ) : null}
      </head>
      <body className={`${outfit.variable} ${jetbrainsMono.variable} font-sans antialiased`} suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}

