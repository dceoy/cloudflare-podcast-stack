import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AwsClient } from 'aws4fetch';
import { audioKey, audioUrl, type SiteConfig } from './config.ts';
import type { Episode } from './show.ts';

const HASH_HEADER = 'x-amz-meta-sha256';
const AUDIO_TYPE = 'audio/mpeg';

/** An R2 bucket behind its S3-compatible API. */
export interface Bucket {
  client: Pick<AwsClient, 'fetch'>;
  /** Endpoint and bucket name, without a trailing slash. */
  url: string;
}

const readAudio = (
  dir: string,
  { file, bytes, sha256 }: Episode['audio'],
): Buffer<ArrayBuffer> => {
  const path = join(dir, file);
  const body = readFileSync(path);
  const actualHash = createHash('sha256').update(body).digest('hex');
  if (body.length !== bytes || actualHash !== sha256) {
    throw new Error(
      `${path} does not match its metadata: ${body.length} bytes, sha256 ${actualHash}`,
    );
  }
  return body;
};

/** Tells whether the bucket already holds the audio of an episode. */
const isStored = async (
  { client }: Bucket,
  objectUrl: string,
  { file, bytes, sha256 }: Episode['audio'],
): Promise<boolean> => {
  const response = await client.fetch(objectUrl, { method: 'HEAD' });
  if (response.status === 404) {
    return false;
  }
  if (!response.ok) {
    throw new Error(`HEAD ${objectUrl}: HTTP ${response.status}`);
  }
  if (
    response.headers.get(HASH_HEADER) !== sha256 ||
    response.headers.get('content-length') !== String(bytes)
  ) {
    throw new Error(
      `The bucket holds different audio as ${file}. Published audio is immutable: use a new file name.`,
    );
  }
  return true;
};

const upload = async (
  { client }: Bucket,
  objectUrl: string,
  sha256: string,
  body: Buffer<ArrayBuffer>,
): Promise<void> => {
  const response = await client.fetch(objectUrl, {
    method: 'PUT',
    headers: {
      'cache-control': 'public, max-age=31536000, immutable',
      'content-type': AUDIO_TYPE,
      // Never replace an object that appeared after the HEAD request.
      'if-none-match': '*',
      // R2 rejects the upload when the body does not have this hash.
      'x-amz-content-sha256': sha256,
      [HASH_HEADER]: sha256,
    },
    body,
  });
  if (!response.ok) {
    throw new Error(
      `PUT ${objectUrl}: HTTP ${response.status} ${await response.text()}`,
    );
  }
};

/**
 * Uploads the audio that the bucket does not have yet, and returns its file
 * names. Every episode is checked before the first upload.
 */
export const syncAudio = async (
  bucket: Bucket,
  config: SiteConfig,
  episodes: Episode[],
  audioDir?: string,
): Promise<string[]> => {
  const missing: Episode['audio'][] = [];
  for (const { audio } of episodes) {
    const objectUrl = `${bucket.url}/${audioKey(config, audio.file)}`;
    if (!(await isStored(bucket, objectUrl, audio))) {
      missing.push(audio);
    }
  }
  if (missing.length > 0 && audioDir === undefined) {
    throw new Error(
      `The bucket does not have these files, and no audio directory was given: ${missing.map(({ file }) => file).join(', ')}`,
    );
  }
  for (const audio of missing) {
    readAudio(audioDir ?? '', audio);
  }
  for (const audio of missing) {
    await upload(
      bucket,
      `${bucket.url}/${audioKey(config, audio.file)}`,
      audio.sha256,
      readAudio(audioDir ?? '', audio),
    );
  }
  return missing.map(({ file }) => file);
};

/** Checks that the public URL of an episode answers as podcast apps need. */
export const checkPublicAudio = async (
  config: SiteConfig,
  { file, bytes }: Episode['audio'],
  request: typeof fetch = fetch,
): Promise<void> => {
  const url = audioUrl(config, file);
  const identity = { 'accept-encoding': 'identity' };

  const head = await request(url, { method: 'HEAD', headers: identity });
  const length = head.headers.get('content-length');
  const type = head.headers.get('content-type');
  if (head.status !== 200 || length !== String(bytes) || type !== AUDIO_TYPE) {
    throw new Error(
      `HEAD ${url}: expected HTTP 200, ${bytes} bytes, ${AUDIO_TYPE}; got HTTP ${head.status}, ${length} bytes, ${type}`,
    );
  }

  const part = await request(url, {
    headers: { ...identity, range: 'bytes=1-2' },
  });
  const contentRange = part.headers.get('content-range');
  await part.body?.cancel();
  if (part.status !== 206 || contentRange !== `bytes 1-2/${bytes}`) {
    throw new Error(
      `GET ${url}: byte ranges do not work; got HTTP ${part.status}, content-range ${contentRange}`,
    );
  }
};
