import { VitePWA } from 'vite-plugin-pwa';
import { appConfig } from '../../packages/shared/build/app';
import { APP_NAME } from '../../packages/shared/src/config/app';

// The mobile app can be installed on a phone and opens without internet.
// Live, worker/index.ts replaces the name, icon and colour below with the institute's own.
export default appConfig('mobile', __dirname, [
  VitePWA({
    registerType: 'autoUpdate',
    injectRegister: null,   // src/main.tsx registers it for this institute's address only
    includeAssets: ['icon.svg', 'apple-touch-icon.png'],
    manifest: {
      name: APP_NAME, short_name: APP_NAME.slice(0, 12), description: 'Daily work of a computer institute',
      theme_color: '#EEF0F6', background_color: '#EEF0F6', display: 'standalone', orientation: 'portrait', start_url: '/app/dashboard', scope: '/app/',
      icons: [
        { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' }, { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,ico,png,svg}', '**/poppins-{latin,devanagari}-[4-7]*.woff2'],
      navigateFallbackDenylist: [/\.(?:xml|txt|webmanifest)$/],
      runtimeCaching: [
        {
          urlPattern: /^https:\/\/[^/]*supabase\.co\/rest\/.*/i,
          handler: "NetworkFirst",
          options: {
            cacheName: "supabase-cache",
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 24, // 24 hours
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
            networkTimeoutSeconds: 10,
          },
        },
        {
          // Only the app's own pictures. Private student photos must not stay on a shared phone.
          urlPattern: ({ url, sameOrigin }) => sameOrigin && /\.(?:png|jpg|jpeg|svg|gif|webp)$/.test(url.pathname),
          handler: "CacheFirst",
          options: {
            cacheName: "images-cache",
            expiration: {
              maxEntries: 50,
              maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
            },
          },
        },
        {
          urlPattern: /\.(?:woff|woff2|ttf|eot)$/,
          handler: "CacheFirst",
          options: {
            cacheName: "fonts-cache",
            expiration: {
              maxEntries: 20,
              maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
            },
          },
        },
      ],
    },
  }),
]);
