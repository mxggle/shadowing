# Updating the Shadowing Library

Edit [v1.json](./v1.json) to add, change or remove a public source. The app displays entries in file order. This file also supplies the fallback bundled with the desktop app. The Library workflow checks changes and does not deploy the site.

## How updates reach learners

Once a desktop version with catalog sync has shipped, publishing changes to `https://shadowing.nihongo.day/library/v1.json` through the existing site deployment is enough for supported source types. Keep the v1 format compatible with installed clients. New import behavior may require a plugin or an app update.

Opening Library shows the last valid local copy immediately, or the bundled copy if needed. The app checks for updates in the background if the last successful check was at least 24 hours ago. It also checks daily while Library stays open. Use the refresh button beside the source count on the Discover tab to check immediately.

A failed request or invalid catalog leaves the current copy in place. Personal sources and bookmarks are stored separately. To undo a published catalog edit, restore the previous valid JSON and redeploy the site.

## Adding a source

Insert an object into `sources`. Choose the language the learner will practise, even when the publisher describes the lesson in another language. Check the link in a signed-out browser and use public resources that learners can access without credentials.

```json
{
  "kind": "feed",
  "language": "ja",
  "title": "Everyday Japanese",
  "url": "https://audio.example.org/shows/japanese.xml"
}
```

- Use `ja`, `en`, `ko`, `fr`, `de`, `es`, `zh` or `other`. The title and optional `author` must be nonempty and fit within 240 characters each.
- Choose `feed` for an RSS feed or Apple Podcasts show and `episode` for an Apple Podcasts episode. Use `yt`, `channel` or `playlist` for YouTube, `audio` or `video` for a direct playable file, `git` for GitHub and `site` for other learning pages.
- Use absolute public HTTPS links up to 2,048 characters long. Omit fragments, trackers, credentials, private feeds and signed URLs. The optional `cover` follows the same rules. YouTube video thumbnails have a default. Other sources without artwork use the app's icons.
- Include each source once. An RSS entry can carry its Apple show ID as a decimal string in `appleId`. A show can also include a public RSS alias in `feedUrl`. Do not add the aliases as separate entries.

## Optional podcast counts

A feed can include a snapshot of up to 100 episodes. Leave the counts out when unknown. The initial snapshot was taken on 2026-12-29.

```json
{
  "durations": [0, 2, 3, 4, 5],
  "timed": [0, 2, 1, 1, 3],
  "videoBins": [0, 2, 1, 2, 2],
  "timedVideo": [0, 2, 0, 1, 0]
}
```

The five counts cover unknown length, up to 3 minutes, over 3 through 5, over 5 through 10, and over 10. `durations` counts all sampled episodes. `timed` and `videoBins` count subsets within each bucket. Include both when providing `timedVideo`, the count of episodes in both subsets. A timed transcript link may be unavailable or in a different language.

## Validation

Keep the document as UTF-8 JSON with `version` set to `1`, a nonempty `sources` array, and a total size of at most 1 MiB. Unknown fields and duplicate links or aliases invalidate the entire update.

Run these commands at the repository root with Node.js 22.

```sh
npm ci
npm test -- --dir src/lib discoveryCatalog.test.ts libraryCatalog.test.ts discovery.test.ts
```

The tests run the same validator as the desktop app. An error such as `sources[2].url` points to the third entry. Validation checks the data offline. Check link availability and transcript quality separately.
