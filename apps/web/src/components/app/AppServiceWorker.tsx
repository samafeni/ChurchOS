'use client';

import { useEffect } from 'react';
import { church } from '@churchos/church-config';

// Registers the church app's service worker (fast start, offline page, push alerts).
export function AppServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register(`/sw.js?app=${church.id}&name=${encodeURIComponent(church.app.name)}`, { scope: '/' }).catch(() => undefined);
  }, []);
  return null;
}
