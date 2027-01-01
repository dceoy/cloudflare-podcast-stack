import { audioUrl, episodeUrl, type SiteConfig, siteUrl } from "./config.ts";
import type { Episode, Show } from "./show.ts";

type Attributes = Record<string, string | number>;

// Everything outside the Char production of XML 1.0.
const ILLEGAL_XML =
  /[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/u;
const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

const assertXmlText = (text: string): string => {
  if (ILLEGAL_XML.test(text)) {
    throw new Error(
      `Text has a character that XML does not allow: ${JSON.stringify(text)}`,
    );
  }
  return text;
};

const escapeXml = (value: string | number | boolean): string =>
  assertXmlText(String(value)).replaceAll(
    /[&<>"']/gu,
    (character) => XML_ESCAPES[character] ?? character,
  );

const cdata = (html: string): string =>
  `<![CDATA[${assertXmlText(html).replaceAll("]]>", "]]]]><![CDATA[>")}]]>`;

/** Builds an element around content that is already XML. */
const element = (
  name: string,
  attributes: Attributes,
  content: string[] = [],
): string => {
  const start = [
    name,
    ...Object.entries(attributes).map(
      ([key, value]) => `${key}="${escapeXml(value)}"`,
    ),
  ].join(" ");
  return content.length > 0
    ? `<${start}>${content.join("")}</${name}>`
    : `<${start}/>`;
};

/** Builds a text element, or nothing when the value is undefined. */
const textElement = (
  name: string,
  value: string | number | boolean | undefined,
  attributes: Attributes = {},
): string =>
  value === undefined ? "" : element(name, attributes, [escapeXml(value)]);

const renderItem = (
  config: SiteConfig,
  show: Show,
  episode: Episode,
): string => {
  const { audio } = episode;
  return element("item", {}, [
    textElement("title", episode.title),
    textElement("link", episodeUrl(config, episode.id)),
    textElement("guid", episode.guid, { isPermaLink: "false" }),
    textElement("pubDate", new Date(episode.publishedAt).toUTCString()),
    textElement("description", episode.description),
    element("content:encoded", {}, [cdata(episode.notesHtml)]),
    element("enclosure", {
      url: audioUrl(config, audio.file),
      length: audio.bytes,
      type: "audio/mpeg",
    }),
    textElement("itunes:duration", audio.seconds),
    textElement("itunes:explicit", episode.explicit ?? show.explicit),
    textElement("itunes:episodeType", episode.type ?? "full"),
    textElement("itunes:season", episode.season),
    textElement("itunes:episode", episode.number),
  ]);
};

/** Renders the RSS 2.0 feed of a show, with the tags Apple Podcasts requires. */
export const renderFeed = (config: SiteConfig, show: Show): string => {
  const home = siteUrl(config);
  const rss = element(
    "rss",
    {
      version: "2.0",
      "xmlns:atom": "http://www.w3.org/2005/Atom",
      "xmlns:content": "http://purl.org/rss/1.0/modules/content/",
      "xmlns:itunes": "http://www.itunes.com/dtds/podcast-1.0.dtd",
    },
    [
      element("channel", {}, [
        element("atom:link", {
          href: `${home}feed.xml`,
          rel: "self",
          type: "application/rss+xml",
        }),
        textElement("title", show.title),
        textElement("link", home),
        textElement("description", show.description),
        textElement("language", show.language),
        textElement("copyright", show.copyright),
        textElement("itunes:author", show.author),
        textElement("itunes:type", show.type),
        textElement("itunes:explicit", show.explicit),
        element("itunes:image", { href: `${home}${show.cover}` }),
        ...show.categories.map(({ name, subcategory }) =>
          element(
            "itunes:category",
            { text: name },
            subcategory
              ? [element("itunes:category", { text: subcategory })]
              : [],
          ),
        ),
        show.owner
          ? element("itunes:owner", {}, [
              textElement("itunes:name", show.owner.name),
              textElement("itunes:email", show.owner.email),
            ])
          : "",
        ...show.episodes.map((episode) => renderItem(config, show, episode)),
      ]),
    ],
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n${rss}\n`;
};
