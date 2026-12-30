import type { MetadataRoute } from 'next';
import { church } from '@churchos/church-config';

const A = `/app/${church.id}`;

// Makes the website installable as the church app (home-screen icon,
// opens full screen). Opens on the member portal.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/portal',
    name: church.app.name,
    short_name: church.app.shortName,
    description: 'Your church family app: services, giving, prayer, training, departments and service checks.',
    start_url: '/portal?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: church.app.backgroundColor,
    theme_color: church.app.themeColor,
    categories: ['lifestyle', 'social'],
    icons: [
      { src: `${A}/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `${A}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `${A}/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Service checks', short_name: 'Checks', url: '/portal/qa', icons: [{ src: `${A}/icon-192.png`, sizes: '192x192' }] },
      { name: 'Give', url: '/portal/give', icons: [{ src: `${A}/icon-192.png`, sizes: '192x192' }] },
      { name: 'Prayer request', short_name: 'Prayer', url: '/portal/prayer', icons: [{ src: `${A}/icon-192.png`, sizes: '192x192' }] },
      { name: 'Messages', url: '/portal/notifications', icons: [{ src: `${A}/icon-192.png`, sizes: '192x192' }] },
    ],
  };
}
