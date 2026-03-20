import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Cashflow Mtaani',
    short_name: 'Cashflow Mtaani',
    description: 'Free Nairobi Gen Z cashflow game for learning money moves through play.',
    start_url: '/',
    display: 'standalone',
    background_color: '#111827',
    theme_color: '#f59e0b',
    orientation: 'portrait',
    lang: 'en-KE',
    categories: ['games', 'education', 'finance'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
