// Wyrd's service worker. It keeps each page you open, and every page when
// you ask, so the school keeps working with no signal. `wyrd build` fills in
// the lists below, and the version changes whenever any file does.
"use strict";

const VERSION = "7e35957baa043859";
const CACHE = "wyrd";
// Kept from the first visit.
const SHELL = ["./", "404.html", "about.html", "favicon.svg", "index.html", "manifest.webmanifest", "style.css", "wyrd.js"];
// Every page there is to save.
const ALL = ["./", "404.html", "about.html", "favicon.svg", "index.html", "manifest.webmanifest", "style.css", "wyrd.js", "threads/air.html", "threads/algorithms.html", "threads/alphabet.html", "threads/atoms.html", "threads/averages.html", "threads/big-numbers.html", "threads/binary.html", "threads/birds.html", "threads/boats.html", "threads/bread.html", "threads/breathing.html", "threads/calendars.html", "threads/cells.html", "threads/chance.html", "threads/clay.html", "threads/climate.html", "threads/clocks.html", "threads/codes.html", "threads/comets-and-meteors.html", "threads/counting.html", "threads/day-and-night.html", "threads/deserts.html", "threads/dyes.html", "threads/earth-size.html", "threads/eclipses.html", "threads/electricity.html", "threads/evolution.html", "threads/fire.html", "threads/first-cities.html", "threads/first-farmers.html", "threads/first-people.html", "threads/fish-and-whales.html", "threads/flowers-and-bees.html", "threads/fractions.html", "threads/friction.html", "threads/frogs.html", "threads/fungi.html", "threads/galaxies.html", "threads/games.html", "threads/glass.html", "threads/graphs.html", "threads/gravity.html", "threads/heat.html", "threads/houses.html", "threads/how-we-know.html", "threads/ice-floats.html", "threads/index.html", "threads/insects.html", "threads/internet.html", "threads/knots.html", "threads/language-families.html", "threads/latitude-longitude.html", "threads/leaves-and-light.html", "threads/libraries.html", "threads/life-and-water.html", "threads/light.html", "threads/magnets.html", "threads/mammals.html", "threads/maps.html", "threads/measuring.html", "threads/metals.html", "threads/mirrors-and-lenses.html", "threads/money.html", "threads/moon-and-tides.html", "threads/moving-plates.html", "threads/music-notes.html", "threads/negative-numbers.html", "threads/ocean-currents.html", "threads/paper-and-printing.html", "threads/pi.html", "threads/planets.html", "threads/poems.html", "threads/primes.html", "threads/proverbs.html", "threads/rainbows.html", "threads/rice.html", "threads/rivers.html", "threads/rocks.html", "threads/sahara-trade.html", "threads/salty-sea.html", "threads/seasons.html", "threads/seeds.html", "threads/silk-roads.html", "threads/sixty.html", "threads/soil.html", "threads/solids.html", "threads/sound.html", "threads/spices.html", "threads/stars.html", "threads/stories.html", "threads/symmetry.html", "threads/telescopes.html", "threads/the-deep-sea.html", "threads/the-sun.html", "threads/tilings.html", "threads/trees.html", "threads/triangles.html", "threads/volcanoes.html", "threads/water-cycle.html", "threads/water.html", "threads/waves.html", "threads/weather.html", "threads/weaving.html", "threads/wheels.html", "threads/writing.html", "threads/wyrd.html", "threads/zero.html"];
// Present once the reader has saved every thread.
const SAVED = "saved-every-thread";

function inScope(path) {
  return new URL(path, self.registration.scope).href;
}

// Saves every page not saved yet. True when all of them are.
async function saveAll(cache) {
  let ok = true;
  for (const path of ALL) {
    if (await cache.match(path)) continue;
    try {
      const res = await fetch(new Request(path, { cache: "reload" }));
      if (res.ok && !res.redirected) await cache.put(path, res);
      else ok = false;
    } catch (e) {
      ok = false;
    }
  }
  if (ok) await cache.put(SAVED, new Response(VERSION));
  return ok;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((p) => new Request(p, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Drop pages that no longer exist. Only this cache: other sites on the
      // same host keep theirs.
      const cache = await caches.open(CACHE);
      const keep = new Set(ALL.concat([SAVED]).map(inScope));
      for (const req of await cache.keys()) {
        if (!keep.has(req.url)) await cache.delete(req);
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type !== "save-all" && type !== "top-up") return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const wanted = type === "save-all" || Boolean(await cache.match(SAVED));
      const saved = wanted ? await saveAll(cache) : false;
      if (event.source) event.source.postMessage({ type: "state", saved, failed: wanted && !saved });
    })()
  );
});

// The page for one not saved yet, with no signal, in the site's language;
// {start} is where its link leads.
const OFFLINE = "<!doctype html><html lang=\"en\" dir=\"ltr\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>Offline · Wyrd</title><body style=\"font:1.125rem/1.6 system-ui,sans-serif;max-width:34rem;margin:3rem auto;padding:0 1.25rem\"><h1>You’re offline</h1><p>This page isn’t saved on this device yet. Pages you have opened before still work.</p><p><a href=\"{start}\">Go to the start</a></p>";

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!url.href.startsWith(self.registration.scope) || url.pathname.endsWith(".zip")) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      // Fetch a fresh copy either way, and keep it for next time.
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok && res.type === "basic" && !res.redirected) {
            event.waitUntil(cache.put(req, res.clone()));
          }
          return res;
        })
        .catch(() => null);
      if (hit) {
        event.waitUntil(fresh);
        return hit;
      }
      const res = await fresh;
      if (res) return res;
      if (req.mode === "navigate") {
        return new Response(OFFLINE.replace("{start}", self.registration.scope), {
          status: 503,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      return Response.error();
    })()
  );
});
