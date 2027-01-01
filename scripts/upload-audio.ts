import process from "node:process";
import { AwsClient } from "aws4fetch";
import { syncAudio } from "../src/lib/audio.ts";
import { readConfig } from "../src/lib/config.ts";
import { loadShow } from "../src/lib/show.ts";

const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
};

const config = readConfig();
const { episodes } = loadShow(config.showDir);
const uploaded = await syncAudio(
  {
    client: new AwsClient({
      service: "s3",
      region: "auto",
      accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
    }),
    url: `https://${requireEnv("CLOUDFLARE_ACCOUNT_ID")}.r2.cloudflarestorage.com/${requireEnv("R2_BUCKET")}`,
  },
  config,
  episodes,
  process.argv[2],
);
console.log(
  `Uploaded ${uploaded.length} of ${episodes.length} audio file(s)`,
  ...uploaded,
);
