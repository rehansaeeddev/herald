// Copies the Vite build (dist) into the backend repo's public/frontend, and writes
// build-info.json (the frontend git short SHA) alongside it. Building across
// folders is fragile (Vite refuses to empty an outDir outside its root, and the
// backend folder name has a space), so we build locally to dist and copy.
//
// Destination: $HERALD_BACKEND_PUBLIC, else the sibling backend's public/frontend.
// Used by vite.config's build plugin, and runnable standalone: `npm run copy`.

import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function copyBuild() {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const outDir = path.join(root, 'dist');
    const dest = process.env.HERALD_BACKEND_PUBLIC
        ? path.resolve(process.env.HERALD_BACKEND_PUBLIC)
        : path.resolve(root, '..', 'herald backend laravel', 'public', 'frontend');

    let sha = 'unknown';
    try {
        sha = execSync('git rev-parse --short=12 HEAD', { cwd: root }).toString().trim();
    } catch {
        // no git (e.g. a tarball build) — leave 'unknown'
    }

    await rm(dest, { recursive: true, force: true });
    await mkdir(dest, { recursive: true });
    await cp(outDir, dest, { recursive: true });
    await writeFile(
        path.join(dest, 'build-info.json'),
        JSON.stringify({ sha, builtAt: new Date().toISOString() }, null, 2),
    );

    return { dest, sha };
}

// Standalone: `node scripts/copy-build.mjs`
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
    copyBuild().then(({ dest, sha }) => console.log(`Copied dist → ${dest} (sha ${sha})`));
}
