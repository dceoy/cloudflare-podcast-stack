import { join } from "node:path";
import { readConfig } from "../src/lib/config.ts";
import { checkCover } from "../src/lib/cover.ts";
import { loadShow } from "../src/lib/show.ts";

const { showDir } = readConfig();
const show = loadShow(showDir);
await checkCover(join(showDir, "public", show.cover));
console.log(`${show.title}: ${show.episodes.length} valid episode(s)`);
