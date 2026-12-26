# WikiSeed-Site

The website at [wikiseed.app](https://wikiseed.app). Plain HTML, CSS and a little
JavaScript: no build step, no dependencies. One Pages Function serves the pages
as Markdown.

Cloudflare Pages publishes `main` as it is, and makes a preview of every other
branch.

## Preview

```
npx wrangler pages dev .
```

Any static file server works too, except for the redirects, the 404 page and the
Markdown.

## Changing a page

The header and footer are repeated in every page, so change them everywhere. The
state of the project is written out in the elements with the ID `none` in `dumps/`
and `status/`, and under "Seeding" in `guide/`.

## Live data

`dumps/` and `status/` show what WikiSeed's server publishes, as soon as there is
a torrent. Until then they show the text in the HTML.

| File | Address |
|---|---|
| Manifest | `https://cdn.wikiseed.app/manifest/latest.json` |
| Manifest, copy | `manifest/latest.json` on `main` of [wikiseed-manifest](https://github.com/WikiSeedProject/wikiseed-manifest) |
| Status | `https://cdn.wikiseed.app/status/public.json` |

The bucket behind `cdn.wikiseed.app` needs a CORS rule that allows `GET` from
`https://wikiseed.app`. Without it browsers can't read these files, and only the
copy on GitHub is used.

## AI agents

- `functions/_middleware.js` makes Markdown out of a page when a program asks for
  it, with `Accept: text/markdown` or by adding `index.md` to the address.
- `_routes.json` lists what doesn't go through it.
- `llms.txt`, `robots.txt` and `sitemap.xml` are written by hand. A new page has to
  be added to `llms.txt` and `sitemap.xml`.

Test it with [isitagentready.com](https://isitagentready.com/).

## Fonts

Headlines are in [Montserrat](https://github.com/JulietaUla/Montserrat) and all other
text is in [Source Serif 4](https://github.com/adobe-fonts/source-serif). Commands and
addresses in the Guide stay in the reader's own monospace font. Both fonts are under the
SIL Open Font License, and their licenses are in `fonts/`.
