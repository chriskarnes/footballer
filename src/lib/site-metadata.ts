import type { Metadata } from 'next';

/**
 * What every page says about itself unless it says otherwise: the marketing
 * site's whole metadata, and the start of an academy's (app layout).
 */
export const baseMetadata = {
  title: 'Train.futbol',
  description: 'Individual soccer training. 786 drills, built around your time and your weaknesses.',
  manifest: '/manifest.webmanifest',
  applicationName: 'Train.futbol',
  appleWebApp: {
    capable: true,
    // What sits under the home-screen icon, where there is room for about 12
    // characters before iOS truncates. The dot is part of the name.
    title: 'Train.futbol',
    // `default` gives dark status-bar text over our light page. `black-translucent`
    // would put white text on a near-white background and make the clock vanish.
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  // Stops iOS turning "1 x 250-500" and every number in the library into a phone link.
  formatDetection: { telephone: false, date: false, address: false, email: false },
  // Next emits the modern `mobile-web-app-capable` from appleWebApp.capable above;
  // older iOS only reads the vendor-prefixed name, so it is added by hand.
  other: { 'apple-mobile-web-app-capable': 'yes' },
} satisfies Metadata;
