import { defineConfig } from 'vite';
/* 글꼴은 woff2 만 싣는다. 구형 woff 908개는 지금 브라우저가 쓰지 않는다 */
const woff2 = { name: 'woff2-only', enforce: 'pre', transform: (c, id) => id.includes('@fontsource') && /\.css/.test(id) ? c.replace(/,\s*url\([^)]+\.woff\)\s*format\('woff'\)/g, '') : null };
export default defineConfig({ plugins: [woff2], base: './', server: { port: 5199, strictPort: true, hmr: false }, worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 } });
