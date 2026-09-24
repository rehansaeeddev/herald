/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { copyBuild } from './scripts/copy-build.mjs';

/**
 * Herald frontend (SPA). Builds to a local `dist` with a manifest, then copies it
 * into the backend's public/frontend (the backend's embedded shell reads the
 * manifest and injects the entry). `base: '/frontend/'` so every asset URL
 * resolves under the static path Laravel serves the build from.
 */
function copyToBackend(): Plugin {
    return {
        name: 'herald-copy-to-backend',
        async closeBundle() {
            const { dest, sha } = await copyBuild();
            this.info(`copied dist → ${dest} (sha ${sha})`);
        },
    };
}

export default defineConfig(({ mode }) => ({
    // Assets are served from /frontend (a static path). /app stays a pure Laravel
    // route (shell, redirect, CSP, catch-all) — the two must never overlap, or a
    // public/app directory would shadow the /app route.
    base: '/frontend/',
    // Dev-only diagnostics compile in only when NOT a production build, so the
    // watchdog code is dead-stripped from `npm run build`. `dev:serve` passes
    // `--mode development`, so it's present there.
    define: {
        __HERALD_DIAG__: JSON.stringify(mode !== 'production'),
    },
    plugins: [react(), copyToBackend()],
    build: {
        outDir: 'dist',
        // Plain filename (not the default .vite/manifest.json) — some nginx configs
        // deny dot-paths, and the backend reads it at public/frontend/manifest.json.
        manifest: 'manifest.json',
        emptyOutDir: true,
        rollupOptions: {
            // Entry must match EmbeddedAppController::ENTRY in the backend.
            input: 'app/main.tsx',
        },
    },
    test: {
        // api.ts is transport logic — mocked fetch, no DOM needed.
        environment: 'node',
        include: ['app/**/*.test.ts', 'app/**/*.test.tsx'],
    },
}));
