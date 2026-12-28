/**
 * `pnpm preview`: a quick production build, then `next start`, for checking the optimised site locally.
 * Skips the type check, the slowest part of a build. `pnpm build`, CI and Vercel still run it.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const nextBin = fileURLToPath(import.meta.resolve('next/dist/bin/next'));
const next = (...args: string[]) =>
  spawnSync(process.execPath, [nextBin, ...args], {
    stdio: 'inherit',
    env: { ...process.env, PREVIEW_BUILD: '1' },
  }).status ?? 1;

process.exit(next('build') || next('start', ...process.argv.slice(2)));
