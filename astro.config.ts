import { join } from "node:path";
import { defineConfig } from "astro/config";
import { readConfig } from "./src/lib/config.ts";

const { origin, slug, showDir } = readConfig();

export default defineConfig({
  site: origin,
  base: `/${slug}/`,
  publicDir: join(showDir, "public"),
  output: "static",
  trailingSlash: "always",
  build: { format: "directory" },
});
