/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.b-cdn.net' }, // Bunny.net Stream
      { protocol: 'https', hostname: '*.r2.dev' }, // Cloudflare R2
    ],
  },
};

module.exports = nextConfig;
