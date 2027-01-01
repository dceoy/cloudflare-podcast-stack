import { readdirSync, readFileSync } from "node:fs";
import { join, parse } from "node:path";
import type { ValidateFunction } from "ajv";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { Marked } from "marked";
import episodeSchema from "../../schemas/episode.schema.json" with {
  type: "json",
};
import showSchema from "../../schemas/show.schema.json" with { type: "json" };

/** Mirrors schemas/show.schema.json. */
export interface ShowMetadata {
  title: string;
  description: string;
  language: string;
  author: string;
  categories: { name: string; subcategory?: string }[];
  explicit: boolean;
  type: "episodic" | "serial";
  cover: string;
  copyright?: string;
  owner?: { name: string; email: string };
}

/** Mirrors schemas/episode.schema.json. */
export interface EpisodeMetadata {
  guid: string;
  title: string;
  description: string;
  publishedAt: string;
  type?: "full" | "trailer" | "bonus";
  season?: number;
  number?: number;
  explicit?: boolean;
  audio: { file: string; bytes: number; seconds: number; sha256: string };
}

export interface Episode extends EpisodeMetadata {
  /** File name without its extension, used in the page URL. */
  id: string;
  notesHtml: string;
}

export interface Show extends ShowMetadata {
  /** Newest first. */
  episodes: Episode[];
}

const MAX_DESCRIPTION_BYTES = 4000;
const EPISODE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const ABSOLUTE_LINK = /^(?:https?:\/\/|mailto:)/u;

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const isShow = ajv.compile<ShowMetadata>(showSchema);
const isEpisode = ajv.compile<EpisodeMetadata>(episodeSchema);

const readJson = <T>(path: string, isValid: ValidateFunction<T>): T => {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`${path}: ${String(error)}`, { cause: error });
  }
  if (!isValid(data)) {
    throw new Error(
      ajv.errorsText(isValid.errors, { dataVar: path, separator: "\n" }),
    );
  }
  return data;
};

const renderNotes = (path: string): string => {
  const marked = new Marked({
    async: false,
    walkTokens: (token) => {
      // Feed readers show the notes outside the site, where relative links break.
      if (
        (token.type === "link" || token.type === "image") &&
        !ABSOLUTE_LINK.test(token["href"])
      ) {
        throw new Error(`${path}: links must be absolute: ${token["href"]}`);
      }
    },
  });
  return marked.parse(readFileSync(path, "utf8"), { async: false }).trim();
};

const findDuplicates = (values: string[]): string[] => [
  ...new Set(values.filter((value, index) => values.indexOf(value) !== index)),
];

const assertUnique = (label: string, values: string[]): void => {
  const duplicates = findDuplicates(values);
  if (duplicates.length > 0) {
    throw new Error(
      `Episodes share the same ${label}: ${duplicates.join(", ")}`,
    );
  }
};

const readEpisodes = (dir: string): Episode[] => {
  const files = readdirSync(dir).map((name) => parse(name));
  const ids = files
    .filter(({ ext }) => ext === ".json")
    .map(({ name }) => name);
  for (const { base, name, ext } of files) {
    if (!([".json", ".md"].includes(ext) && EPISODE_ID.test(name))) {
      throw new Error(
        `${join(dir, base)}: expected <id>.json or <id>.md, where the id is lowercase words joined by hyphens`,
      );
    }
    if (!ids.includes(name)) {
      throw new Error(`${join(dir, base)}: ${name}.json is missing`);
    }
  }
  return ids.map((id) =>
    Object.assign(readJson(join(dir, `${id}.json`), isEpisode), {
      id,
      notesHtml: renderNotes(join(dir, `${id}.md`)),
    }),
  );
};

/** Reads and validates show.json and every episode of a show directory. */
export const loadShow = (dir: string): Show => {
  const showPath = join(dir, "show.json");
  const show = readJson(showPath, isShow);
  if (Buffer.byteLength(show.description) > MAX_DESCRIPTION_BYTES) {
    throw new Error(
      `${showPath}: description is longer than ${MAX_DESCRIPTION_BYTES} bytes`,
    );
  }

  const episodes = readEpisodes(join(dir, "episodes"));
  if (episodes.length === 0) {
    throw new Error(`${dir}: a show needs at least one episode`);
  }
  assertUnique(
    "guid",
    episodes.map(({ guid }) => guid),
  );
  assertUnique(
    "audio file",
    episodes.map(({ audio }) => audio.file),
  );
  const fullEpisodes = episodes.filter(({ type = "full" }) => type === "full");
  assertUnique(
    "season and number",
    fullEpisodes
      .filter(({ number }) => number !== undefined)
      .map(({ season, number }) => `${season ?? "-"}/${number}`),
  );
  const unnumbered = fullEpisodes.find(({ number }) => number === undefined);
  if (show.type === "serial" && unnumbered) {
    throw new Error(
      `${unnumbered.id}: full episodes of a serial show need a number`,
    );
  }

  return {
    ...show,
    episodes: episodes.sort(
      (a, b) =>
        Date.parse(b.publishedAt) - Date.parse(a.publishedAt) ||
        a.id.localeCompare(b.id),
    ),
  };
};
