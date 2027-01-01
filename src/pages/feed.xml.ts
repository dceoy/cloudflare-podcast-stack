import type { APIRoute } from "astro";
import { renderFeed } from "../lib/feed.ts";
import { config, show } from "../lib/site.ts";

export const GET: APIRoute = () =>
  new Response(renderFeed(config, show), {
    headers: { "content-type": "application/xml" },
  });
