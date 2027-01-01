import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { type Bucket, checkPublicAudio, syncAudio } from '../src/lib/audio.ts';
import { type Episode, loadShow } from '../src/lib/show.ts';
import { config, makeTempDir, SAMPLE_DIR } from './helpers.ts';

const BODY = 'not really an MP3 file';
const SHA256 = createHash('sha256').update(BODY).digest('hex');
const KEY = 'audio/my-show/pilot.mp3';

const [sample] = loadShow(SAMPLE_DIR).episodes;
assert.ok(sample);
const episode: Episode = {
  ...sample,
  audio: { file: 'pilot.mp3', bytes: BODY.length, seconds: 1, sha256: SHA256 },
};

const makeAudioDir = (body: string): string => {
  const dir = makeTempDir();
  writeFileSync(join(dir, 'pilot.mp3'), body);
  return dir;
};

/** An in-memory bucket that records the headers of every stored object. */
const makeBucket = () => {
  const objects = new Map<string, Headers>();
  const bucket: Bucket = {
    url: 'https://r2.example.com/bucket',
    client: {
      fetch: async (input, init) => {
        const key = (input as string).replace(
          'https://r2.example.com/bucket/',
          '',
        );
        if (init?.method === 'PUT') {
          const headers = new Headers(init.headers);
          headers.set(
            'content-length',
            String((init.body as Uint8Array).byteLength),
          );
          objects.set(key, headers);
          return new Response();
        }
        const headers = objects.get(key);
        return new Response(null, headers ? { headers } : { status: 404 });
      },
    },
  };
  return { bucket, objects };
};

test('uploads missing audio once, under the path of its public URL', async () => {
  const { bucket, objects } = makeBucket();
  const dir = makeAudioDir(BODY);
  assert.deepEqual(await syncAudio(bucket, config, [episode], dir), [
    'pilot.mp3',
  ]);
  const stored = objects.get(KEY);
  assert.equal(stored?.get('content-type'), 'audio/mpeg');
  assert.equal(stored?.get('if-none-match'), '*');
  assert.equal(stored?.get('x-amz-content-sha256'), SHA256);

  assert.deepEqual(await syncAudio(bucket, config, [episode]), []);
});

test('uploads nothing when a file is missing or differs from its metadata', async () => {
  const { bucket, objects } = makeBucket();
  const other = {
    ...episode,
    audio: { ...episode.audio, file: 'other.mp3' },
  };
  await assert.rejects(syncAudio(bucket, config, [episode]), /pilot\.mp3/);
  await assert.rejects(
    syncAudio(bucket, config, [episode, other], makeAudioDir(BODY)),
    /other\.mp3/,
  );
  await assert.rejects(
    syncAudio(bucket, config, [episode], makeAudioDir('changed')),
    /does not match its metadata/,
  );
  assert.equal(objects.size, 0);
});

test('refuses to replace published audio', async () => {
  const { bucket } = makeBucket();
  await syncAudio(bucket, config, [episode], makeAudioDir(BODY));
  const changed = {
    ...episode,
    audio: { ...episode.audio, sha256: 'f'.repeat(64) },
  };
  await assert.rejects(
    syncAudio(bucket, config, [changed], makeAudioDir(BODY)),
    /immutable/,
  );
});

const serve =
  ({ ranges }: { ranges: boolean }): typeof fetch =>
  async (_input, init) => {
    const headers = new Headers({
      'content-type': 'audio/mpeg',
      'content-length': String(BODY.length),
    });
    if (init?.method === 'HEAD') {
      return new Response(null, { headers });
    }
    if (!ranges) {
      return new Response(BODY, { headers });
    }
    headers.set('content-range', `bytes 1-2/${BODY.length}`);
    return new Response(BODY.slice(1, 3), { status: 206, headers });
  };

test('accepts public audio only with HEAD and byte ranges', async () => {
  await checkPublicAudio(config, episode.audio, serve({ ranges: true }));
  await assert.rejects(
    checkPublicAudio(config, episode.audio, serve({ ranges: false })),
    /byte ranges do not work; got HTTP 200/,
  );
  await assert.rejects(
    checkPublicAudio(
      config,
      { ...episode.audio, bytes: 1 },
      serve({ ranges: true }),
    ),
    /expected HTTP 200, 1 bytes/,
  );
});
