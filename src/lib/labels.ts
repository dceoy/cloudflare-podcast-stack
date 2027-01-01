const en = {
  skip: 'Skip to content',
  episodes: 'Episodes',
  feed: 'RSS feed',
  notFound: 'Page not found',
};

const TRANSLATIONS: Record<string, typeof en> = {
  en,
  ja: {
    skip: '本文へ移動',
    episodes: 'エピソード',
    feed: 'RSS フィード',
    notFound: 'ページが見つかりません',
  },
};

/** Interface text in the language of the show, or in English. */
export const getLabels = (language: string): typeof en =>
  TRANSLATIONS[language.split('-')[0] ?? ''] ?? en;

/** Formats the calendar date as written in the metadata, whatever its offset. */
export const formatDate = (publishedAt: string, language: string): string =>
  new Date(publishedAt.slice(0, 10)).toLocaleDateString(language, {
    dateStyle: 'long',
    timeZone: 'UTC',
  });

export const formatDuration = (seconds: number): string => {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
    : `${minutes}:${pad(seconds % 60)}`;
};
