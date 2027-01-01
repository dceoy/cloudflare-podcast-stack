import { checkPublicAudio } from '../src/lib/audio.ts';
import { readConfig } from '../src/lib/config.ts';
import { loadShow } from '../src/lib/show.ts';

const config = readConfig();
const { episodes } = loadShow(config.showDir);
for (const { audio } of episodes) {
  await checkPublicAudio(config, audio);
}
console.log(`${episodes.length} audio URL(s) support HEAD and byte ranges`);
