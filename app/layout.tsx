import './globals.css'
import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Cashflow Mtaani MVP',
  description: 'Sponsor-ready financial education game prototype for Kenyan youth.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Cashflow Mtaani',
  },
  formatDetection: {
    telephone: false,
  },
}

export const viewport: Viewport = {
  themeColor: '#f59e0b',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
