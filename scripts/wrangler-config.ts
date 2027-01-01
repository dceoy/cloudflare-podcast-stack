import { writeFileSync } from 'node:fs';
import { readConfig } from '../src/lib/config.ts';
import { wranglerConfig } from '../src/lib/wrangler.ts';

writeFileSync(
  'wrangler.json',
  `${JSON.stringify(wranglerConfig(readConfig()), null, 2)}\n`,
);
