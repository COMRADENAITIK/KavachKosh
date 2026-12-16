import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function listPublicAssets() {
  try {
    const dir = path.resolve(process.cwd(), 'public', 'assets');
    return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  } catch {
    return [];
  }
}

export default defineConfig({
  define: {
    __PUBLIC_ASSETS__: JSON.stringify(listPublicAssets()),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icon.svg',
        'assets/kavachkosh-logo.png',
        'assets/kavachkosh-logo-192.png',
        'assets/kavachkosh-splash.mp4',
        'assets/onboarding-workers.png',
      ],
      manifest: {
        name: 'KavachKosh',
        short_name: 'KavachKosh',
        description: 'Citizen-first worker rights & welfare app protecting informal workers from wage theft.',
        theme_color: '#0A2E5C',
        background_color: '#F4F6F9',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/assets/kavachkosh-logo-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/assets/kavachkosh-logo.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,mp4}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
});
