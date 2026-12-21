# Quill What's New

Each folder here is one entry: what one Quill release brought to customers, with the text in `index.mdx` and the images
next to it. The entries are listed at [docs.ravendb.net/quill/whats-new](https://docs.ravendb.net/quill/whats-new), and
the docs build publishes them as a JSON feed at `/quill/whats-new/feed.json`, for the Quill dashboard to read.

## What the customer sees

The docs list page shows every entry, newest first, and for each one:

- the title and the date,
- a lead image, where there is one,
- a bulleted list of the features, each as its name and one sentence about it,
- a **Read more** link to the full entry here.

The Quill dashboard will show the excerpt of the newest entry: the text above the `{/* truncate */}` marker. The
dashboard will read the excerpt from the feed, which carries the excerpt in a field of its own (`_ravendb.excerpt`).
The details below the marker are for the entry's own page here.

## When to add an entry

Add one entry per Quill release, and merge it when the release is available to customers.

## Naming an entry

An entry is named after its Quill release:

|          | Quill 7.2.12               |
| -------- | -------------------------- |
| Folder   | `2027-01-12-quill-7.2.12/` |
| `title`  | `Quill 7.2.12`             |
| `slug`   | `quill-7.2.12`             |

The date in the folder name is the day the release becomes available to customers. The title is only the release's
version.

## Adding an entry

1. Create the entry's folder, `quill-whats-new/YYYY-MM-DD-quill-<version>/`, and an `index.mdx` in it.
2. Fill in the frontmatter.
3. Write the excerpt: an optional lead image, and a bullet list of features.
4. Add the `{/* truncate */}` marker.
5. Below the marker, write a `##` section per feature.
6. Put the images in the entry's folder.
7. Check the entry locally and open a pull request.

### Frontmatter

```yaml
---
title: "Quill 7.2.12"
description: "Quill now connects to Oracle Database and Azure SQL Database, and you can set Quill up from Claude, Copilot, or Cursor."
slug: quill-7.2.12
---
```

| Field         | What it is                                                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`       | `Quill <version>`. Shown on the list page, on the entry page, and in the side list of all updates.                                                                           |
| `description` | One sentence summing up the release. Used by search engines and as the feed item's `summary`.                                                                                |
| `slug`        | The URL: `/quill/whats-new/<slug>`, written as `quill-<version>`. Without it, the URL would carry the date. It must be unique: a repeated slug puts two entries on one URL. |
| `image`       | Optional: the JPEG copy of the cover (see [Cover](#cover)). It becomes the page's `og:image`, the picture of a link preview. Without it, a shared link shows the generic docs card. |

Don't set `date`, `authors`, or `tags`. The date comes from the folder name, and the entries have no authors or tags.

### Excerpt

The excerpt is everything above `{/* truncate */}`: an optional lead image, followed by a bullet list with one item
per feature. Each item holds the feature's name in bold on its first line, and one sentence on what the customer can
now do on its second line.

```mdx
- **Oracle Database support**  
  Quill can now use Oracle Database 19c and later as a source database, so you can build agents on the data you keep in Oracle.
- **Azure SQL Database support**  
  Quill now works with Azure SQL Database, and with SQL Server users whose only role is `db_owner`.

{/* truncate */}
```

- End the name's line with two spaces, so the sentence starts on a line of its own. Don't put a colon after the name.
- The feed carries each bullet as a `feature` block, with the name as its `name` and the sentence as its `text`.
- Keep each bullet to one sentence. The details belong below the marker, behind **Read more**.

### Below the truncate marker

Add a `##` section for each feature, named like its bold name, with the details: what changed, why it matters, any
requirements or limits, and a link to the Quill page that covers the feature. Add an image to a section where it helps.

### Images

- Put the images in the entry's folder, next to `index.mdx`, and reference them with a relative path: `./<file>.webp`.
  Each release keeps its own images.
- Use `.webp`, and keep each file lean (re-encode at quality ~80).
- Copy a screenshot from an `assets` folder under `quill/`, or take a new one. Never reference those folders directly:
  an entry records one release, and must not change when the docs re-shoot a figure.
- Give each image alt text that says what it shows.
- The feed carries the images of the excerpt to the dashboard too. Put an image below the marker if it should appear
  only here.

### Cover

The lead image is the entry's cover: it opens the entry, and its JPEG copy is the link preview.

1. Capture the release's main feature.
2. Make the cover 1200 x 630 pixels, the size that link previews expect.
3. Save the cover as `cover-<version>.webp` (quality ~80) for the excerpt, and as `cover-<version>.jpg` (quality ~85)
   for `image`. Link previews get the JPEG, because LinkedIn does not reliably show a WebP `og:image`.

### Links

Link to Quill pages by URL (`/quill/getting-started/connecting-your-database`), not by file path: links to files of
the `quill` docs are not resolved from an entry. Take `#anchors` from the built page, not from a guessed heading slug.

### Checking it locally

```bash
npm run start:current
```

The entry appears at `http://localhost:3000/quill/whats-new`.

The Quill dashboard will show only what the feed carries, so check the feed as well. `npm run start:current` does not
write the feed; only a build does:

```bash
npm run build:current
npm run serve
```

Then open the feed of your local build, e.g., `http://localhost:3000/quill/whats-new/feed.json`, and find your entry.
The entry's `_ravendb.excerpt` field holds what the dashboard will show: check that it has a `feature` block (a name
and a text) for each bullet, and an `image` block for the cover, if the entry has one.

## Rules that are easy to miss

The dashboard picks the newest entry and decides whether the entry is new by its date:

- **One entry per day.** A second entry with the same date is not shown as new to a customer who already saw the first.
- **Never date an entry in the future.** A merged entry is published right away and stays the newest entry, so the
  dashboard keeps showing it instead of any entry merged after it with an earlier date.
- **Don't change the date of a published entry.** Moving the date later shows the entry again to everyone who already
  saw it. Fixing the text or an image is safe.
