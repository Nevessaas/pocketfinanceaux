// Aggressive PWA update system - forces immediate cache clearing and reload

// Version tracking to detect updates
const APP_VERSION_KEY = 'pocketfinance_app_version';
const CURRENT_VERSION = Date.now().toString(); // Changes on each build

// Force clear ALL caches immediately
export const clearAllCaches = async () => {
  if ('caches' in window) {
    const cacheNames = await caches.keys();
    console.log('[PWA] Clearing all caches:', cacheNames);
    await Promise.all(cacheNames.map(cacheName => caches.delete(cacheName)));
    console.log('[PWA] All caches cleared');
  }
};

// Unregister all service workers and clear caches
export const forceFullReset = async () => {
  console.log('[PWA] Forcing full reset...');
  
  // Clear all caches first
  await clearAllCaches();
  
  // Unregister all service workers
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    console.log('[PWA] Unregistering', registrations.length, 'service workers');
    
    await Promise.all(registrations.map(reg => reg.unregister()));
    console.log('[PWA] All service workers unregistered');
  }
};

// Check for updates and force reload if new version detected
export const checkForUpdates = async () => {
  if (!('serviceWorker' in navigator)) return;

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    
    for (const registration of registrations) {
      // Force update check
      await registration.update();
      
      // If there's a waiting service worker, activate it immediately
      if (registration.waiting) {
        console.log('[PWA] New version waiting, activating...');
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      
      // Listen for new service worker becoming active
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('[PWA] New version installed, forcing activation...');
              newWorker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        }
      });
    }
    
    // Listen for controller change and reload immediately
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      console.log('[PWA] Controller changed, reloading...');
      window.location.reload();
    });
    
  } catch (error) {
    console.error('[PWA] Update check failed:', error);
  }
};

// Check if this is a new version and force update
export const checkVersionAndUpdate = async () => {
  const storedVersion = localStorage.getItem(APP_VERSION_KEY);
  const buildVersion = import.meta.env.VITE_BUILD_TIME || CURRENT_VERSION;
  
  console.log('[PWA] Stored version:', storedVersion, 'Current build:', buildVersion);
  
  // If version changed, force full reset
  if (storedVersion && storedVersion !== buildVersion) {
    console.log('[PWA] Version mismatch detected! Forcing update...');
    
    // Clear everything
    await forceFullReset();
    
    // Update stored version
    localStorage.setItem(APP_VERSION_KEY, buildVersion);
    
    // Force reload
    window.location.reload();
    return;
  }
  
  // Store current version
  localStorage.setItem(APP_VERSION_KEY, buildVersion);
};

// Initialize PWA update system
export const initPWAUpdates = async () => {
  console.log('[PWA] Initializing update system...');
  
  // Check version first
  await checkVersionAndUpdate();
  
  // Then check for service worker updates
  await checkForUpdates();
  
  // Set up periodic update checks (every 30 seconds)
  setInterval(async () => {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        await registration.update();
      }
    }
  }, 30000);
};
