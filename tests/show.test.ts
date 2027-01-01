import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { checkCover } from '../src/lib/cover.ts';
import { loadShow } from '../src/lib/show.ts';
import { copySample, makeTempDir, patchJson, SAMPLE_DIR } from './helpers.ts';

const FIRST = 'episodes/first-night.json';
const SECOND = 'episodes/fog-and-bells.json';

test('loads the sample show, newest episode first', async () => {
  const show = loadShow(SAMPLE_DIR);
  assert.deepEqual(
    show.episodes.map(({ id }) => id),
    ['fog-and-bells', 'first-night'],
  );
  await checkCover(join(SAMPLE_DIR, 'public', show.cover));
});

test('rejects invalid metadata', () => {
  const cases: [string, object, RegExp][] = [
    ['show.json', { title: undefined }, /title/],
    ['show.json', { unknown: 1 }, /additional properties/],
    ['show.json', { description: 'あ'.repeat(1334) }, /4000 bytes/],
    [FIRST, { publishedAt: '2026-02-30T00:00:00Z' }, /publishedAt/],
    [FIRST, { publishedAt: '2026-02-03' }, /publishedAt/],
    [FIRST, { audio: { file: '../a.mp3', bytes: 0 } }, /audio/],
    [FIRST, { guid: '5f0c1a52-6d0e-4a8f-9a53-2f4be1d7c002' }, /same guid/],
    [FIRST, { number: 2 }, /same season and number/],
  ];
  for (const [file, changes, message] of cases) {
    const dir = copySample();
    patchJson(join(dir, file), changes);
    assert.throws(() => loadShow(dir), message, JSON.stringify(changes));
  }
});

test('requires episode numbers only in serial shows', () => {
  const dir = copySample();
  patchJson(join(dir, SECOND), { number: undefined });
  assert.equal(loadShow(dir).episodes.length, 2);
  patchJson(join(dir, 'show.json'), { type: 'serial' });
  assert.throws(() => loadShow(dir), /fog-and-bells: .* need a number/);
});

test('rejects unpaired and unexpected episode files', () => {
  const withoutNotes = copySample();
  rmSync(join(withoutNotes, 'episodes/first-night.md'));
  assert.throws(() => loadShow(withoutNotes), /first-night\.md/);

  const withoutMetadata = copySample();
  rmSync(join(withoutMetadata, FIRST));
  assert.throws(
    () => loadShow(withoutMetadata),
    /first-night\.json is missing/,
  );

  const withAudio = copySample();
  writeFileSync(join(withAudio, 'episodes/first-night.mp3'), '');
  assert.throws(() => loadShow(withAudio), /first-night\.mp3: expected/);
});

test('rejects relative links in show notes', () => {
  const dir = copySample();
  writeFileSync(join(dir, 'episodes/first-night.md'), '[map](/map)');
  assert.throws(() => loadShow(dir), /links must be absolute: \/map/);
});

test('rejects covers that Apple Podcasts refuses', async () => {
  const path = join(makeTempDir(), 'cover.png');
  await sharp({
    create: { width: 1300, height: 1400, channels: 4, background: '#0000' },
  }).toFile(path);
  await assert.rejects(
    checkCover(path),
    /not square .* not 1400 to 3000 px .* alpha channel/,
  );
});
