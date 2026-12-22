import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // App cài trên điện thoại (PWA). Service worker chỉ có ở bản build, đăng ký trong src/pwa/serviceWorker.ts.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Sổ luyện chữ',
        short_name: 'Luyện chữ',
        description: 'Học từ vựng tiếng Nhật JLPT N5–N3 mỗi ngày',
        lang: 'vi',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#F6F1E7',
        background_color: '#F6F1E7',
        icons: [192, 512].flatMap((size) => [
          { src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any' as const },
          { src: `/icon-maskable-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose: 'maskable' as const },
        ]),
      },
      workbox: {
        // Chỉ lưu giao diện (BR-262, BR-263): không có luật nào cho /api, nên API, ảnh đề và âm thanh luôn
        // đi thẳng ra mạng. Font Nhật nặng nên không lưu sẵn cả bộ, chỉ giữ phần đã dùng (runtimeCaching).
        globPatterns: ['**/*.{js,css,html,svg,png}', 'assets/{be-vietnam-pro,fraunces}-*.woff2'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api(\/|$)/, /^\/uploads(\/|$)/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/noto-[^/]+\.woff2$/,
            handler: 'CacheFirst',
            options: { cacheName: 'jp-fonts', expiration: { maxEntries: 300 } },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // Giữ đúng cổng 5173: backend chỉ nhận Origin http://localhost:5173 (CORS_ORIGIN). Cổng bận
    // thì báo lỗi luôn thay vì tự đổi sang 5174 rồi mọi request đổi dữ liệu bị 403.
    strictPort: true,
    // Chuyển /api sang backend (cổng 4000), để trình duyệt thấy frontend và API cùng một
    // origin — cookie hoạt động, không cần CORS.
    proxy: {
      '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:4000',
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // Giới hạn số worker để chạy ổn định trên máy ít RAM.
    maxWorkers: 2,
  },
});
