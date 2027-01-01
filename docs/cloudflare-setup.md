# Cloudflare setup

Do this once for all shows. The examples use the zone `example.com`, the public host `podcast.example.com`, and the bucket `podcast-audio`. Use hosts one level below the zone, because Universal SSL does not cover deeper ones.

1. **Bucket:** create an R2 bucket named `podcast-audio`.

2. **Bucket domain:** in the bucket settings, connect the custom domain `podcast-audio.example.com`. Cloud Connector needs it, and it must be in the same zone as the public host. It never appears in a feed, so the audio can move later without changing a public URL.

3. **DNS record:** add a proxied `AAAA` record for `podcast` with the content `100::`. This placeholder lets Cloudflare receive the requests, and Worker routes need it.

4. **Cloud Connector rule:** under **Rules** > **Cloud Connector**, choose Cloudflare R2, the bucket, and its custom domain, with this expression:

   ```text
   http.host eq "podcast.example.com" and starts_with(http.request.uri.path, "/audio/")
   ```

5. **Workers token:** create an API token with the account permission **Workers Scripts: Edit** and the zone permission **Workers Routes: Edit**, limited to this account and zone. This is `CLOUDFLARE_API_TOKEN`.

6. **R2 token:** create an R2 API token with **Object Read & Write** on this bucket only. It gives `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`.

Add the two tokens and the account ID as Actions secrets of each content repository.

## Check the audio path

Byte ranges through Cloud Connector can only be tested against the real zone. The workflow checks every episode before it deploys. To check by hand after an upload:

```sh
curl -sI https://podcast.example.com/audio/my-show/pilot.mp3
curl -s -o /dev/null -D - -H 'Range: bytes=1-2' https://podcast.example.com/audio/my-show/pilot.mp3
```

The first command must return `200` with `content-length`, and the second must return `206` with `content-range: bytes 1-2/<size>`.

If Cloudflare challenges these requests, exclude the host from the bot rules, because podcast apps and directories cannot answer a challenge either.
