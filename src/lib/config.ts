import process from "node:process";

/** Where a show is published, and the directory that holds its content. */
export interface SiteConfig {
  slug: string;
  origin: string;
  showDir: string;
}

const SAMPLE: Record<string, string> = {
  PODCAST_SLUG: "sample-show",
  PODCAST_BASE_URL: "https://podcast.example.com",
  PODCAST_SHOW_DIR: "examples/sample-show",
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const MAX_SLUG_LENGTH = 40;
// The audio of every show is served under this path on the shared host.
const AUDIO_PREFIX = "audio";

const parseOrigin = (value: string): string => {
  const url = URL.parse(value);
  // Comparing the whole URL rejects a path, query, fragment, or credentials.
  if (url?.protocol !== "https:" || url.href !== `${url.origin}/`) {
    throw new Error(
      `PODCAST_BASE_URL must be an HTTPS origin without a path, such as https://podcast.example.com: ${value}`,
    );
  }
  return url.origin;
};

const parseSlug = (slug: string): string => {
  if (!SLUG.test(slug) || slug.length > MAX_SLUG_LENGTH) {
    throw new Error(
      `PODCAST_SLUG must be lowercase words joined by hyphens, at most ${MAX_SLUG_LENGTH} characters: ${slug}`,
    );
  }
  if (slug === AUDIO_PREFIX) {
    throw new Error(
      `PODCAST_SLUG must not be "${AUDIO_PREFIX}": that path serves the audio of every show`,
    );
  }
  return slug;
};

/** Reads the PODCAST_* variables; with none of them set, returns the sample show. */
export const readConfig = (
  env: Record<string, string | undefined> = process.env,
): SiteConfig => {
  const names = Object.keys(SAMPLE);
  const missing = names.filter((name) => !env[name]);
  if (missing.length > 0 && missing.length < names.length) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}`);
  }
  const values = missing.length === 0 ? env : SAMPLE;
  return {
    slug: parseSlug(values["PODCAST_SLUG"] ?? ""),
    origin: parseOrigin(values["PODCAST_BASE_URL"] ?? ""),
    showDir: values["PODCAST_SHOW_DIR"] ?? "",
  };
};

export const siteUrl = ({ origin, slug }: SiteConfig): string =>
  `${origin}/${slug}/`;

export const episodeUrl = (config: SiteConfig, id: string): string =>
  `${siteUrl(config)}episodes/${id}/`;

/** The R2 object key, which is also the path of the public URL. */
export const audioKey = ({ slug }: SiteConfig, file: string): string =>
  `${AUDIO_PREFIX}/${slug}/${file}`;

export const audioUrl = (config: SiteConfig, file: string): string =>
  `${config.origin}/${audioKey(config, file)}`;
