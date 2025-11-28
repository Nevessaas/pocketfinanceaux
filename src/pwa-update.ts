// Force PWA update check on page load
export const checkForUpdates = async () => {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    
    for (const registration of registrations) {
      // Force update check
      await registration.update();
      
      // If there's a waiting service worker, activate it immediately
      if (registration.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    }
    
    // Listen for controller change and reload
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    });
  }
};

// Clear old caches manually
export const clearOldCaches = async () => {
  if ('caches' in window) {
    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames.map(cacheName => {
        // Keep only the current workbox caches
        if (!cacheName.includes('workbox-precache')) {
          return caches.delete(cacheName);
        }
      })
    );
  }
};

