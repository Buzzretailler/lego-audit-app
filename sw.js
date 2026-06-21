/* LEGO Experience Audit — service worker
   Cache the app SHELL for instant/offline launch. NEVER cache data.json (always fresh). */
var SHELL = 'lea-shell-v2';
var ASSETS = [
  './', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(SHELL).then(function(c){ return c.addAll(ASSETS).catch(function(){}); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){ if(k!==SHELL) return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var url = e.request.url;
  // Never cache the data feed or GitHub API — always go to network.
  if (url.indexOf('data.json') !== -1 || url.indexOf('api.github.com') !== -1) return;
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(function(hit){
      return hit || fetch(e.request).then(function(res){
        var copy = res.clone();
        caches.open(SHELL).then(function(c){ try{ c.put(e.request, copy); }catch(_){} });
        return res;
      }).catch(function(){ return hit; });
    })
  );
});
