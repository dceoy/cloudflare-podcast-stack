import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SiteConfig } from '../src/lib/config.ts';

export const SAMPLE_DIR = 'examples/sample-show';

export const config: SiteConfig = {
  slug: 'my-show',
  origin: 'https://podcast.example.com',
  showDir: SAMPLE_DIR,
};

/** Creates an empty temporary directory. */
export const makeTempDir = (): string =>
  mkdtempSync(join(tmpdir(), 'podcast-'));

/** Copies the sample show to a temporary directory that a test can change. */
export const copySample = (): string => {
  const dir = makeTempDir();
  cpSync(SAMPLE_DIR, dir, { recursive: true });
  return dir;
};

/** Merges changes into a JSON file; an undefined value removes its key. */
export const patchJson = (path: string, changes: object): void => {
  const data = JSON.parse(readFileSync(path, 'utf8')) as object;
  writeFileSync(path, JSON.stringify({ ...data, ...changes }));
};
