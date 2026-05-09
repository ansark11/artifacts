// Service worker — minimal placeholder for MV3 requirement

// Grant content scripts access to session storage.
// Called at module level so it runs every time the service worker starts up,
// not just on install — service workers can be suspended and restarted.
chrome.storage.session.setAccessLevel({
  accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS',
});

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', () => {
  self.clients.claim();
});
