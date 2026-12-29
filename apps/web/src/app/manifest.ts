import type { MetadataRoute } from 'next';

// Makes the website installable as the church app (home-screen icon,
// opens full screen). Opens on the member portal.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/portal',
    name: 'RCCG Carlisle Prayer Chapel',
    short_name: 'RCCG Carlisle',
    description: 'Your church family app: services, giving, prayer, training, departments and service checks.',
    start_url: '/portal?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FAF6EE',
    theme_color: '#0E1E45',
    categories: ['lifestyle', 'social'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Service checks', short_name: 'Checks', url: '/portal/qa', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'Give', url: '/portal/give', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'Prayer request', short_name: 'Prayer', url: '/portal/prayer', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'Messages', url: '/portal/notifications', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
