/** @type {import('next').NextConfig} */
// The browser talks to the API through the website's own address
// (/api/... is forwarded to the API container). That keeps the sign-in
// cookie first-party: when the browser called the API's own address
// directly, the cookie belonged to a different site, so the website never
// saw it and every sign-in bounced straight back to the login page.
const API_PROXY_TARGET = process.env.API_INTERNAL_URL;

const nextConfig = {
  reactStrictMode: true,
  // The church's names, places and codes (plain JavaScript shared with the API).
  transpilePackages: ['@churchos/church-config'],
  async rewrites() {
    if (!API_PROXY_TARGET || API_PROXY_TARGET.startsWith('/')) return [];
    return [{ source: '/api/:path*', destination: `${API_PROXY_TARGET.replace(/\/$/, '')}/:path*` }];
  },
  images: {
    // WebP is quick to make and much smaller than JPEG. Resized images are
    // kept for a year (file names change whenever a photo changes).
    formats: ['image/webp'],
    minimumCacheTTL: 31536000,
    deviceSizes: [640, 828, 1080, 1280, 1600, 1920, 2400],
    remotePatterns: [
      { protocol: 'https', hostname: '*.b-cdn.net' }, // Bunny.net Stream
      { protocol: 'https', hostname: '*.r2.dev' }, // Cloudflare R2
    ],
  },
};

module.exports = nextConfig;
