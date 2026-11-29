// Minimal service worker: makes the dashboard installable ("Install app" / home-screen app).
// It caches nothing on purpose: every open shows the current version and fresh data.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
