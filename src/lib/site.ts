import { readConfig } from './config.ts';
import { loadShow } from './show.ts';

/** The one show that this build publishes. */
export const config = readConfig();
export const show = loadShow(config.showDir);
