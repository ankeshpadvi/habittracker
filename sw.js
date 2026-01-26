// Service Worker for Habit & Finance Tracker PWA
const CACHE_NAME = 'habit-tracker-v1.0.0';
const STATIC_CACHE = 'habit-tracker-static-v1.0.0';
const DYNAMIC_CACHE = 'habit-tracker-dynamic-v1.0.0';

// Files to cache for offline functionality
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/script-enhanced.js',
  '/finance-tracker.js',
  '/mongodb-sync.js',
  '/manifest.json',
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('🔧 Service Worker: Installing...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('📦 Service Worker: Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('✅ Service Worker: Static assets cached');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('❌ Service Worker: Failed to cache static assets:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('🔄 Service Worker: Activating...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
              console.log('🗑️ Service Worker: Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('✅ Service Worker: Activated and old caches cleaned');
        return self.clients.claim();
      })
      .catch((error) => {
        console.error('❌ Service Worker: Failed to activate:', error);
      })
  );
});

// Fetch event - serve cached content when offline
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Skip external API calls
  if (url.origin !== self.location.origin && !url.hostname.includes('mongodb.com')) {
    return;
  }
  
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        // Return cached version if available
        if (cachedResponse) {
          console.log('📦 Serving from cache:', request.url);
          return cachedResponse;
        }
        
        // Otherwise fetch from network
        return fetch(request)
          .then((networkResponse) => {
            // Don't cache non-successful responses
            if (!networkResponse || networkResponse.status !== 200) {
              return networkResponse;
            }
            
            // Clone the response since it can only be used once
            const responseClone = networkResponse.clone();
            
          // Cache dynamic content
          if (isStaticAsset(request.url)) {
            caches.open(STATIC_CACHE)
              .then((cache) => {
                cache.put(request, responseClone);
                console.log('💾 Cached static asset:', request.url);
              });
          } else {
            caches.open(DYNAMIC_CACHE)
              .then((cache) => {
                cache.put(request, responseClone);
                console.log('💾 Cached dynamic content:', request.url);
              });
          }
          
          return networkResponse;
        })
        .catch((error) => {
          console.error('❌ Network request failed:', error);
          
          // Try to serve from cache for dynamic content too
          if (request.url.includes('/api/')) {
            return new Response(
              JSON.stringify({ 
                error: 'Offline - Please check your internet connection',
                offline: true 
              }),
              {
                status: 503,
                statusText: 'Service Unavailable',
                headers: { 'Content-Type': 'application/json' }
              }
            );
          }
          
          // Return cached version or offline page
          return caches.match(request) || caches.match('/index.html');
        });
      })
  );
});

// Helper function to check if URL is a static asset
function isStaticAsset(url) {
  const staticExtensions = ['.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.woff', '.woff2'];
  const urlPath = new URL(url).pathname;
  return staticExtensions.some(ext => urlPath.endsWith(ext)) || 
         urlPath.includes('/icons/') || 
         urlPath.includes('/splash/') ||
         url.includes('cdn.tailwindcss.com') ||
         url.includes('cdnjs.cloudflare.com') ||
         url.includes('cdn.jsdelivr.net') ||
         url.includes('fonts.googleapis.com');
}

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  console.log('🔄 Background sync triggered:', event.tag);
  
  if (event.tag === 'background-sync') {
    event.waitUntil(
      // Process offline queue
      processOfflineQueue()
    );
  }
});

// Process offline queue when back online
async function processOfflineQueue() {
  try {
    // Get offline queue from IndexedDB
    const offlineQueue = await getOfflineQueue();
    
    for (const item of offlineQueue) {
      try {
        // Retry the failed request
        await fetch(item.url, item.options);
        console.log('✅ Synced offline item:', item.url);
        
        // Remove from queue
        await removeFromOfflineQueue(item.id);
      } catch (error) {
        console.error('❌ Failed to sync item:', item.url, error);
      }
    }
  } catch (error) {
    console.error('❌ Background sync failed:', error);
  }
}

// IndexedDB operations for offline queue
async function getOfflineQueue() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('HabitTrackerOfflineDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['offlineQueue'], 'readonly');
      const store = transaction.objectStore('offlineQueue');
      const getAllRequest = store.getAll();
      
      getAllRequest.onsuccess = () => resolve(getAllRequest.result);
      getAllRequest.onerror = () => reject(getAllRequest.error);
    };
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('offlineQueue')) {
        db.createObjectStore('offlineQueue', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
}

async function removeFromOfflineQueue(id) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('HabitTrackerOfflineDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['offlineQueue'], 'readwrite');
      const store = transaction.objectStore('offlineQueue');
      const deleteRequest = store.delete(id);
      
      deleteRequest.onsuccess = () => resolve();
      deleteRequest.onerror = () => reject(deleteRequest.error);
    };
  });
}

// Push notification handler
self.addEventListener('push', (event) => {
  console.log('📬 Push notification received:', event);
  
  const options = {
    body: event.data ? event.data.text() : 'You have new updates!',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'explore',
        title: 'Open App',
        icon: '/icons/checkmark.png'
      },
      {
        action: 'close',
        title: 'Close',
        icon: '/icons/xmark.png'
      }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification('Habit & Finance Tracker', options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  console.log('🔔 Notification clicked:', event);
  
  event.notification.close();
  
  if (event.action === 'explore') {
    // Open the app
    event.waitUntil(
      clients.openWindow('/')
    );
  } else if (event.action === 'close') {
    // Just close the notification
    event.notification.close();
  } else {
    // Default action - open the app
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});

// Message handler for communication with main app
self.addEventListener('message', (event) => {
  console.log('📨 Message received in service worker:', event.data);
  
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Periodic background sync (if supported)
self.addEventListener('periodicsync', (event) => {
  console.log('⏰ Periodic sync triggered:', event.tag);
  
  if (event.tag === 'periodic-sync') {
    event.waitUntil(
      // Sync data with server
      syncDataWithServer()
    );
  }
});

// Sync data with server
async function syncDataWithServer() {
  try {
    // This would sync with your MongoDB server
    console.log('🔄 Periodic sync with server');
    
    // Example: Fetch latest data from server
    const response = await fetch('/api/sync/check');
    if (response.ok) {
      console.log('✅ Periodic sync successful');
    }
  } catch (error) {
    console.error('❌ Periodic sync failed:', error);
  }
}

// Cleanup old caches periodically
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CACHE_CLEANUP') {
    cleanupOldCaches();
  }
});

async function cleanupOldCaches() {
  try {
    const cacheNames = await caches.keys();
    const oldCaches = cacheNames.filter(name => 
      name !== STATIC_CACHE && name !== DYNAMIC_CACHE
    );
    
    await Promise.all(
      oldCaches.map(cacheName => caches.delete(cacheName))
    );
    
    console.log('🗑️ Old caches cleaned up');
  } catch (error) {
    console.error('❌ Cache cleanup failed:', error);
  }
}
