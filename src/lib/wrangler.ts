import type { SiteConfig } from "./config.ts";

/** Builds the configuration of the assets-only Worker that serves one show. */
export const wranglerConfig = ({ origin, slug }: SiteConfig): object => {
  const { host } = new URL(origin);
  return {
    $schema: "./node_modules/wrangler/config-schema.json",
    name: `podcast-${slug}`,
    compatibility_date: "2026-12-01",
    workers_dev: false,
    preview_urls: false,
    // The first route only redirects to the trailing slash. A single
    // "<slug>*" route would also catch every show whose slug starts with it.
    routes: [`${host}/${slug}`, `${host}/${slug}/*`],
    assets: {
      directory: "./dist",
      base_path: `/${slug}`,
      html_handling: "force-trailing-slash",
      not_found_handling: "404-page",
    },
  };
};
