// Splash screen, service worker registration and PWA install prompt.

document.addEventListener('DOMContentLoaded', () => {
    const splashScreen = document.getElementById('splashScreen');
    const app = document.getElementById('app');

    setTimeout(() => {
        splashScreen.classList.remove('splash-phase-1');
        splashScreen.classList.add('splash-phase-2');
    }, 2000);

    setTimeout(() => {
        splashScreen.classList.add('splash-fade-out');
    }, 3000);

    setTimeout(() => {
        splashScreen.style.display = 'none';
        if (app) app.style.display = '';
    }, 3500);
});

if ('serviceWorker' in navigator) {
    // When an updated service worker takes over a page the old one was serving,
    // reload once so the page runs the new code instead of the stale copy.
    const hadController = !!navigator.serviceWorker.controller;
    let reloadingForUpdate = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloadingForUpdate) return;
        reloadingForUpdate = true;
        window.location.reload();
    });

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then((registration) => {
            })
            .catch((error) => {
            });
    });
}

// PWA Install Toast - Show only after ALL images are cached
let deferredPrompt;
let imagesReady = false;
let totalExpectedImages = 0;
const pwaToast = document.getElementById('pwaToast');
const installBtn = document.getElementById('installPwa');
const dismissBtn = document.getElementById('dismissPwa');

function isInstallBarDismissed() {
    try {
        return sessionStorage.getItem('pwaBarDismissed') === '1';
    } catch (e) {
        return false;
    }
}

function showInstallBar() {
    if (pwaToast && !isInstallBarDismissed()) pwaToast.classList.add('show');
}

if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
        pwaToast.classList.remove('show');
        try {
            sessionStorage.setItem('pwaBarDismissed', '1');
        } catch (e) { }
    });
}

console.log('🎯 PWA Install: Initializing...');

// Calculate expected total images from all JSON files
async function getExpectedImageCount() {
    const imageSets = ['content/showcase-images.json', 'content/real-images.json', 'content/ai-images.json'];
    let totalCount = 0;
    
    for (const setFile of imageSets) {
        try {
            const response = await fetch(setFile);
            if (response.ok) {
                const images = await response.json();
                totalCount += images.length;
            }
        } catch (error) {
            console.log(`⚠️ PWA Install: Could not load ${setFile}`);
        }
    }
    
    console.log(`🧮 PWA Install: Expected total images: ${totalCount}`);
    return totalCount;
}

// Check if ALL expected images are cached
async function checkIfImagesAreCached() {
    if ('caches' in window) {
        try {
            const cacheNames = await caches.keys();
            console.log('📂 PWA Install: Available caches:', cacheNames);
            
            // Try to find the latest cache
            const targetCache = cacheNames.find(name => name.startsWith('authenta-check'));
            if (!targetCache) {
                console.log('ℹ️ PWA Install: No authenta-check cache found yet');
                return false;
            }
            
            const cache = await caches.open(targetCache);
            const keys = await cache.keys();
            const imageCount = keys.filter(req => req.url.includes('/images/')).length;
            
            console.log(`📦 PWA Install: Found ${imageCount} cached images in ${targetCache}`);
            
            // Consider caching complete if we have a substantial number of images cached
            // This accounts for missing/failed images that the SW already attempted
            if (imageCount >= 150 || (totalExpectedImages > 0 && imageCount >= totalExpectedImages * 0.9)) {
                console.log(`✅ PWA Install: Cache appears complete with ${imageCount} images (expected ~${totalExpectedImages})`);
                imagesReady = true;
                return true;
            } else {
                console.log(`⏳ PWA Install: Still caching ${imageCount}/${totalExpectedImages} images...`);
            }
        } catch (error) {
            console.log('ℹ️ PWA Install: Could not check cache:', error);
        }
    }
    return false;
}

// Initialize expected count
getExpectedImageCount().then(count => {
    totalExpectedImages = count;
    console.log(`📊 PWA Install: Tracking ${totalExpectedImages} total images`);
});

// Listen for service worker messages
if ('serviceWorker' in navigator) {
    console.log('✅ PWA Install: Service Worker supported');
    
    navigator.serviceWorker.addEventListener('message', (event) => {
        console.log('📨 PWA Install: Received message from SW:', event.data);
        if (event.data && event.data.type === 'IMAGES_CACHED') {
            const cachedCount = event.data.count;
            const totalImages = event.data.total;
            const missedCount = event.data.missed || 0;
            
            if (missedCount > 0) {
                console.log(`📦 PWA Install: Service Worker cached ${cachedCount}/${totalImages} images (${missedCount} not found)`);
            } else {
                console.log(`📦 PWA Install: Service Worker cached ${cachedCount}/${totalImages} images (all found)`);
            }
            
            // Mark as ready when caching process is complete (regardless of missing images)
            if (event.data.cachingComplete && totalImages > 0) {
                console.log('✅ PWA Install: Image caching process complete - ready to show install!');
                imagesReady = true;
                
                // If we already have the install prompt, show the toast now
                if (deferredPrompt && pwaToast) {
                    console.log('🎉 PWA Install: Showing toast (caching complete + prompt available)');
                    showInstallBar();
                } else {
                    console.log('⏳ PWA Install: Caching complete, waiting for install prompt...');
                }
            }
        } else if (event.data && event.data.type === 'IMAGES_CACHING_PROGRESS') {
            const cachedCount = event.data.count;
            const totalImages = event.data.total;
            console.log(`⏳ PWA Install: Caching progress ${cachedCount}/${totalImages} images...`);
            // Don't show install prompt during partial caching
        }
    });
    
    // Also listen on the controller for messages
    navigator.serviceWorker.ready.then(async (registration) => {
        console.log('✅ PWA Install: Service Worker is ready');
        
        // Check if caching is already complete by checking cache directly
        setTimeout(async () => {
            if (!imagesReady) {
                console.log('🔍 PWA Install: Checking if caching already completed...');
                const isComplete = await checkIfImagesAreCached();
                if (isComplete) {
                    console.log('✅ PWA Install: Cache check confirms images are ready!');
                    imagesReady = true;
                    if (deferredPrompt && pwaToast) {
                        console.log('🎉 PWA Install: Showing toast (cache check passed)');
                        showInstallBar();
                    }
                }
            }
        }, 1000); // Wait 1 second for any pending messages
    });
} else {
    console.log('❌ PWA Install: Service Worker not supported');
}

window.addEventListener('beforeinstallprompt', async (e) => {
    console.log('🔔 PWA Install: beforeinstallprompt event fired');
    // Prevent the default browser install prompt
    e.preventDefault();
    // Store the event for later use
    deferredPrompt = e;
    
    // Only show toast if images are confirmed ready by service worker
    if (imagesReady && pwaToast) {
        console.log('🎉 PWA Install: Showing toast immediately (prompt + all images confirmed cached)');
        showInstallBar();
    } else {
        console.log(`⏳ PWA Install: Install prompt available, but waiting for ALL images to finish caching (imagesReady: ${imagesReady})`);
        console.log(`📊 PWA Install: Expected ${totalExpectedImages} images, will wait for service worker confirmation`);
    }
});

if (installBtn) {
    installBtn.addEventListener('click', async () => {
        console.log('👆 PWA Install: Install button clicked');
        if (!deferredPrompt) {
            console.log('❌ PWA Install: No deferred prompt available');
            return;
        }
        
        console.log('📱 PWA Install: Showing browser install prompt...');
        // Show the browser's install prompt
        deferredPrompt.prompt();
        
        // Wait for the user's response
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`✅ PWA Install: User choice - ${outcome}`);
        
        // Hide toast after user responds (accepted or dismissed)
        if (pwaToast) {
            pwaToast.classList.remove('show');
            console.log('👋 PWA Install: Toast hidden');
        }
        
        // Clear the deferred prompt
        deferredPrompt = null;
    });
}

// Hide toast when app is successfully installed
window.addEventListener('appinstalled', () => {
    console.log('🎊 PWA Install: App successfully installed!');
    if (pwaToast) {
        pwaToast.classList.remove('show');
    }
});
