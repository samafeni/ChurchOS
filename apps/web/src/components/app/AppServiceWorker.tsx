'use client';

import { useEffect } from 'react';

// Registers the church app's service worker (fast start, offline page, push alerts).
export function AppServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  }, []);
  return null;
}
