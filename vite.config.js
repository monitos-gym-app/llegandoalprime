import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: { chunkSizeWarningLimit: 1500 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'llegandoalprime',
        short_name: 'llegandoalprime',
        description: 'Registra tus comidas y calorías, a la chilena.',
        lang: 'es-CL',
        theme_color: '#2bb673',
        background_color: '#fff8ef',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        navigateFallbackDenylist: [/^\/__/],
        // La base de supermercado se guarda en el celular la primera vez y se actualiza en segundo plano.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname === '/off-chile.json',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'alimentos-off' }
          }
        ]
      }
    })
  ]
});
