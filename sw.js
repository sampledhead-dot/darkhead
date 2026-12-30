/* DarkHead web instalada: solo sirve para recibir imágenes con «Compartir». No guarda la app ni toca ninguna otra petición. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'POST' || !new URL(e.request.url).pathname.endsWith('/compartir')) return;
  e.respondWith((async () => {
    try { const F = (await e.request.formData()).getAll('f').filter(f => f && f.size).slice(0, 6), c = await caches.open('dh-compartido'); for (const k of await c.keys()) await c.delete(k); for (let i = 0; i < F.length; i++) await c.put('./compartido-' + i, new Response(F[i], { headers: { 'Content-Type': F[i].type || 'image/png' } })); } catch (x) { /* se abre la app igualmente */ }
    return Response.redirect('./?compartido=1', 303);
  })());
});
