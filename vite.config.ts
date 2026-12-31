import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { APP_NAME } from "./src/config/app";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    { name: "app-name", transformIndexHtml: (html: string) => html.replaceAll("%APP_NAME%", APP_NAME) },
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME.slice(0, 12),
        description: "Enquiries, admissions, batches, attendance and fees of a computer institute",
        theme_color: "#EEF0F6",
        background_color: "#EEF0F6",
        display: "standalone",
        
        scope: "/",
        start_url: "/",
        categories: ["business", "education", "productivity"],
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        shortcuts: [
          {
            name: "Dashboard",
            short_name: "Dashboard",
            description: "View your dashboard",
            url: "/dashboard",
          },
          {
            name: "Students",
            short_name: "Students",
            description: "Manage students",
            url: "/students",
          },
          {
            name: "Attendance",
            short_name: "Attendance",
            description: "Mark attendance",
            url: "/attendance",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg}", "**/poppins-{latin,devanagari}-[4-7]*.woff2"],
        // The public website and the admin portal are not part of the installed app.
        globIgnores: ["**/SiteApp-*", "**/AdminApp-*"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api/, /^\/admin(\/|$)/, /^\/site\/[^/]+(\/(?!(app|portal)(\/|$)).*)?$/, /\.(?:xml|txt|webmanifest)$/],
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
      devOptions: {
        enabled: false,
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
