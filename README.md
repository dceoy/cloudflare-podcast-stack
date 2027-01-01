# cloudflare-podcast-stack

Reusable podcast hosting stack on Cloudflare. Each show lives in its own content repository and calls the workflow of this repository, which validates the show, builds an [Astro](https://astro.build/) site and an RSS feed, uploads new audio to R2, and deploys the site as a Worker.

Every show shares one host and is separated by path:

| URL                                  | Served by                                          |
| ------------------------------------ | -------------------------------------------------- |
| `https://<host>/<slug>/`             | Worker `podcast-<slug>` (static assets only)       |
| `https://<host>/<slug>/feed.xml`     | The same Worker                                    |
| `https://<host>/audio/<slug>/<file>` | R2, through one Cloud Connector rule for all shows |

Audio goes to R2 because podcast apps need byte-range requests, which Workers static assets do not support.

## Publish a show

1. Set up the shared host, bucket, and tokens once: [docs/cloudflare-setup.md](docs/cloudflare-setup.md).

2. Create a content repository with this layout. [examples/sample-show](examples/sample-show) is a complete example.

   ```text
   show.json              Show metadata (schemas/show.schema.json)
   public/cover.png       Cover image, and any other static file
   episodes/<id>.json     Episode metadata (schemas/episode.schema.json)
   episodes/<id>.md       Show notes
   ```

3. Call the workflow, pinned to a commit of this repository:

   ```yaml
   name: Publish
   on:
     push:
       branches: [main]
     pull_request:
   permissions:
     contents: read
   jobs:
     show:
       uses: dceoy/cloudflare-podcast-stack/.github/workflows/deploy-show.yml@<commit SHA>
       with:
         slug: my-show
         base-url: https://podcast.example.com
         bucket: podcast-audio
         deploy: ${{ github.event_name == 'push' }}
       secrets:
         CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
         CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
         R2_ACCESS_KEY_ID: ${{ secrets.R2_ACCESS_KEY_ID }}
         R2_SECRET_ACCESS_KEY: ${{ secrets.R2_SECRET_ACCESS_KEY }}
   ```

Without `deploy`, the workflow only validates and builds, and needs no secrets.

### Audio

Audio files are never committed. The episode metadata records the file name, size, duration, and SHA-256 hash, which these commands print:

```sh
stat --format=%s episode.mp3
ffprobe -v error -show_entries format=duration -of csv=p=0 episode.mp3
sha256sum episode.mp3
```

New files reach the bucket in one of two ways:

- **From a workflow:** an earlier job of the same run uploads the files as an artifact, and `audio-artifact` names it.
- **From a computer:** run `pnpm audio:upload <directory>` with the variables below plus `CLOUDFLARE_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY`.

A deployment stops before it changes the site when a file is missing from the bucket, differs from its metadata, or does not answer HEAD and byte-range requests at its public URL.

### What must not change after publishing

- **`slug` and `base-url`:** they are part of every URL that podcast apps store.
- **`guid`:** a new value makes apps show the episode again.
- **Episode file names:** the `<id>` is part of the page URL.
- **Audio files:** the upload never replaces one. To fix audio, use a new file name and keep the `guid`.

Merging publishes at once. `publishedAt` only sets the order and the displayed date.

## Develop

```sh
pnpm install
pnpm dev
```

The commands use the sample show unless all three of these variables are set:

| Variable           | Example                       |
| ------------------ | ----------------------------- |
| `PODCAST_SLUG`     | `my-show`                     |
| `PODCAST_BASE_URL` | `https://podcast.example.com` |
| `PODCAST_SHOW_DIR` | `../my-show`                  |

Before a commit, run `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm validate`, and `pnpm build`.
