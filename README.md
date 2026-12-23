# WikiSeed-Site

The website at [wikiseed.app](https://wikiseed.app). Plain HTML, CSS and a little
JavaScript: no build step, no dependencies.

Cloudflare Pages publishes `main` as it is, and makes a preview of every other
branch.

## Preview

```
npx wrangler pages dev .
```

Any static file server works too, except for the redirects and the 404 page.

## Changing a page

The header and footer are repeated in every page, so change them everywhere. The
state of the project is written out in three places: the steps in `index.html`,
and the elements with the ID `none` in `dumps/` and `status/`.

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

## Font

[Archivo](https://github.com/Omnibus-Type/Archivo), under the SIL Open Font
License in `fonts/LICENSE.txt`.
