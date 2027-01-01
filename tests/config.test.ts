import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audioUrl, episodeUrl, readConfig } from '../src/lib/config.ts';
import { wranglerConfig } from '../src/lib/wrangler.ts';

const env = {
  PODCAST_SLUG: 'my-show',
  PODCAST_BASE_URL: 'https://podcast.example.com',
  PODCAST_SHOW_DIR: 'show',
};

test('builds every public URL from the base URL and the slug', () => {
  const config = readConfig(env);
  assert.equal(
    episodeUrl(config, 'pilot'),
    'https://podcast.example.com/my-show/episodes/pilot/',
  );
  assert.equal(
    audioUrl(config, 'pilot.mp3'),
    'https://podcast.example.com/audio/my-show/pilot.mp3',
  );
});

test('uses the sample show only when no variable is set', () => {
  assert.equal(readConfig({}).slug, 'sample-show');
  assert.throws(
    () => readConfig({ PODCAST_SLUG: 'my-show' }),
    /PODCAST_BASE_URL, PODCAST_SHOW_DIR/,
  );
});

test('rejects slugs that are reserved or unsafe in a URL', () => {
  for (const slug of [
    'audio',
    'My-Show',
    'a/b',
    '-a',
    'a--b',
    'a'.repeat(41),
  ]) {
    assert.throws(
      () => readConfig({ ...env, PODCAST_SLUG: slug }),
      /PODCAST_SLUG/,
    );
  }
});

test('rejects base URLs that are not an HTTPS origin', () => {
  for (const url of [
    'http://podcast.example.com',
    'https://podcast.example.com/shows',
    'https://podcast.example.com?a=1',
    'https://user@podcast.example.com',
    'podcast.example.com',
  ]) {
    assert.throws(
      () => readConfig({ ...env, PODCAST_BASE_URL: url }),
      /PODCAST_BASE_URL/,
    );
  }
});

test('routes only the path of the show to its Worker', () => {
  const { name, routes, assets } = wranglerConfig(readConfig(env)) as {
    name: string;
    routes: string[];
    assets: { base_path: string };
  };
  assert.equal(name, 'podcast-my-show');
  assert.deepEqual(routes, [
    'podcast.example.com/my-show',
    'podcast.example.com/my-show/*',
  ]);
  assert.equal(assets.base_path, '/my-show');
});
