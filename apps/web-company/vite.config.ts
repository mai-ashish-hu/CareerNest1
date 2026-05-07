import { vitePlugin as remix } from '@remix-run/dev';
import { sentryRemixVitePlugin } from '@sentry/remix';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

const appBasePath = process.env.APP_BASE_PATH || '/';
const sentrySourcemapsEnabled = Boolean(process.env.SENTRY_AUTH_TOKEN);

function manualChunks(id: string) {
    if (id.includes('agora-rtc-sdk-ng')) return 'vendor-agora';
    if (id.includes('/node_modules/ably/') || id.includes('/node_modules/ably')) return 'vendor-ably';
    if (id.includes('lucide-react')) return 'vendor-icons';
    if (id.includes('@remix-run') || id.includes('/react/') || id.includes('/react-dom/')) {
        return 'vendor-react';
    }
    return undefined;
}

export default defineConfig({
    plugins: [
        remix({ ssr: true, basename: appBasePath }),
        sentryRemixVitePlugin(),
        tsconfigPaths(),
        tailwindcss(),
    ],
    build: {
        sourcemap: sentrySourcemapsEnabled,
        rollupOptions: {
            output: {
                manualChunks,
            },
        },
    },
    ssr: { noExternal: ['@careernest/ui', '@careernest/lib', '@careernest/shared'] },
    server: {
        port: 3004,
        proxy: {
            '/api': { target: 'http://localhost:4000', changeOrigin: true },
            '/ws': { target: 'ws://localhost:4000', ws: true, changeOrigin: true },
        },
    },
});
