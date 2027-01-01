import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOMParser, type Element, onErrorStopParsing } from '@xmldom/xmldom';
import { renderFeed } from '../src/lib/feed.ts';
import { loadShow, type Show } from '../src/lib/show.ts';
import { config, SAMPLE_DIR } from './helpers.ts';

const sample = loadShow(SAMPLE_DIR);

/** Parses the feed, which fails on malformed XML, and returns its channel. */
const parseChannel = (show: Show): Element => {
  const xml = renderFeed(config, show);
  const document = new DOMParser({
    onError: onErrorStopParsing,
  }).parseFromString(xml, 'text/xml');
  const channel = document.getElementsByTagName('channel')[0];
  assert.ok(channel);
  return channel;
};

const find = (parent: Element, name: string): Element => {
  const element = parent.getElementsByTagName(name)[0];
  assert.ok(element, `<${name}> is missing`);
  return element;
};

const read = (parent: Element, name: string): string | null =>
  find(parent, name).textContent;

test('renders the tags that podcast directories require', () => {
  const channel = parseChannel(sample);
  assert.equal(read(channel, 'title'), 'The Lighthouse Log');
  assert.equal(read(channel, 'language'), 'en');
  assert.equal(read(channel, 'itunes:explicit'), 'false');
  const category = find(channel, 'itunes:category');
  assert.equal(category.getAttribute('text'), 'Fiction');
  assert.equal(find(category, 'itunes:category').getAttribute('text'), 'Drama');
  assert.equal(
    find(channel, 'itunes:image').getAttribute('href'),
    'https://podcast.example.com/my-show/cover.png',
  );
  assert.equal(
    find(channel, 'atom:link').getAttribute('href'),
    'https://podcast.example.com/my-show/feed.xml',
  );
  assert.equal(channel.getElementsByTagName('itunes:owner').length, 0);

  const item = find(channel, 'item');
  assert.equal(read(item, 'title'), 'Fog & bells');
  assert.equal(read(item, 'guid'), '5f0c1a52-6d0e-4a8f-9a53-2f4be1d7c002');
  assert.equal(find(item, 'guid').getAttribute('isPermaLink'), 'false');
  assert.equal(read(item, 'pubDate'), 'Sun, 11 Jan 2026 21:00:00 GMT');
  assert.equal(read(item, 'itunes:duration'), '3625');
  const enclosure = find(item, 'enclosure');
  assert.equal(
    enclosure.getAttribute('url'),
    'https://podcast.example.com/audio/my-show/fog-and-bells.mp3',
  );
  assert.equal(enclosure.getAttribute('length'), '58012800');
  assert.equal(enclosure.getAttribute('type'), 'audio/mpeg');
});

test('keeps markup in metadata and notes from breaking the feed', () => {
  const title = `<b>"A" & 'B'</b>`;
  const notesHtml = '<p>a ]]> b</p>';
  const channel = parseChannel({
    ...sample,
    title,
    episodes: sample.episodes.map((episode) => ({ ...episode, notesHtml })),
  });
  assert.equal(read(channel, 'title'), title);
  assert.equal(read(channel, 'content:encoded'), notesHtml);
});

test('rejects characters that XML does not allow', () => {
  assert.throws(
    () => renderFeed(config, { ...sample, title: 'bell\u0007' }),
    /XML does not allow/,
  );
});
