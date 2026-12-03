/* splityy service worker: lets recently opened pages work without signal.
 *
 *  - /_next/static/* and icons: cache-first (file names change when content changes)
 *  - page navigations: network-first; a copy of each successful page is kept, and served
 *    when offline. Never-visited pages fall back to /offline.
 *  - everything else (server actions, Supabase, RSC fetches): straight to the network.
 *    A failed RSC fetch makes Next.js do a full page load, which lands in the rules above.
 *  - signing out (POST /auth/signout) wipes saved pages: they contain that person's data.
 */
const VERSION = "v5";
const STATIC = `tabby-static-${VERSION}`;
const PAGES = `tabby-pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const NEVER_CACHE = ["/login", "/auth", "/join"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC);
      await cache.addAll(["/manifest.webmanifest", "/icons/192.png"]);
      // The offline page must work with no network at all, so save its JS/CSS too.
      const res = await fetch(OFFLINE_URL);
      if (res.ok) {
        await cache.put(OFFLINE_URL, res.clone());
        await saveAssetsOf(res);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![STATIC, PAGES].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function cacheablePage(url) {
  return !NEVER_CACHE.some((p) => url.pathname === p || url.pathname.startsWith(p + "/"));
}

async function savePage(request, response) {
  // Don't keep redirects (e.g. to /login when signed out) or errors.
  if (!response.ok || response.redirected || response.type !== "basic") return;
  const cache = await caches.open(PAGES);
  await cache.put(request.url, response.clone());
  await saveAssetsOf(response.clone());
}

// A saved page is useless offline without its JavaScript/CSS. Pages saved in the background
// were never rendered, so their files were never fetched: find them in the HTML (script tags
// and the inline React payload both name them) and save any we don't have yet.
async function saveAssetsOf(response) {
  try {
    const html = await response.text();
    const urls = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || []);
    const cache = await caches.open(STATIC);
    for (const path of urls) {
      if (await cache.match(path)) continue;
      try {
        const res = await fetch(path);
        if (res.ok) await cache.put(path, res);
      } catch {
        /* offline: skip */
      }
    }
  } catch {
    /* not text, or aborted */
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.method === "POST" && url.pathname === "/auth/signout") {
    event.waitUntil(caches.delete(PAGES));
    return;
  }
  if (request.method !== "GET") return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) caches.open(STATIC).then((c) => c.put(request, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (cacheablePage(url)) event.waitUntil(savePage(request, res));
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(PAGES);
          const saved = (await cache.match(request.url)) || (await cache.match(url.origin + url.pathname));
          if (saved) return saved;
          // Never saved: send the browser to /offline (served from the cache), so the address
          // matches the page and Next.js's router isn't confused.
          if (url.pathname === OFFLINE_URL) return (await caches.match(OFFLINE_URL)) || Response.error();
          return Response.redirect(OFFLINE_URL, 302);
        }),
    );
  }
});

// The app asks us to save pages in the background (e.g. every group's "Add expense"),
// so they open offline even if the user never visited them.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "warm" || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    (async () => {
      for (const path of event.data.urls.slice(0, 60)) {
        const url = new URL(path, self.location.origin);
        if (url.origin !== self.location.origin || !cacheablePage(url)) continue;
        try {
          const req = new Request(url.href, { credentials: "same-origin", headers: { Accept: "text/html" } });
          await savePage(req, await fetch(req));
        } catch {
          /* offline or failed: skip */
        }
      }
    })(),
  );
});
