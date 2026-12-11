# Release 181 (landing page link-preview tags): prepared, not released

Written by the lead on 2026-12-11 (10:46 AM PT) for the reviewer's order "Landing page: add link-preview tags". The release is **prepared and not run**: the owner runs the launcher. Nothing was pushed to main, and no launcher was run by the lead.

## Where it is

- **Branch feat/landing-link-preview, commit b4523be09daaef6b8c2cb9f0c44429f8e0f7d873**, pushed to rabbit-hole (remote equals local). It is a direct child of main bf389cad2401c4e080c360ac67b0b822de9887c8, so the release is a fast-forward. Main was re-read from the remote at 10:44 AM PT and had not moved.
- Release worktree C:/s/r181-landing (LF checkout, clean). Two files changed: `packages/web/design/rabbit-hole-hero.html` (14 lines added to the head, `head-diff.patch`) and the new test `packages/web/src/landing/landing-link-preview.test.mjs`. No other page, no visible text, no `<title>` change.
- **Recovery branch recovery/landing-link-preview-181**, a24593960a16aae6485ae97e96ca5f59d4e20494, pushed. A strict descendant of the release commit whose tree is main's bf389cad2 tree (it removes the 14 lines and the test).
- **Preview record f6adddd4f236baba** for b4523be09: build, affected-tests, smoke and preview pass; clone `rabbit-hole-web-dev-r181-landing`; broad CI and the release gate recorded as bypassed. `mvp-fast-path.mjs verify --sha b4523be09... --fetch` accepts it, recovery branch included. The preview log is `preview-181-run.out`.
- Launcher (the owner runs it): `C:\s\spec\release-queue\release-181-landing-link-preview.cmd`; pins `181-landing-link-preview.pins`; generator `C:/s/gen1-prep/mk-release-181.mjs`. The launcher is a copy of release 178's with the name, number and SHA replaced (checked: no 178 text remains), CRLF. Not run: the lead does not run launchers, so its paths were read, not exercised; the pins file was sourced and prints the right SHA, base, worktree and recovery branch.

## The diff of the head

```html
<meta name="description" content="Bring your sources, explanations, notes and practice together on one learning canvas. Ask questions, explore ideas and learn at your own pace.">
<meta property="og:title" content="Rabbit Hole: an adaptive learning canvas">
<meta property="og:description" content="Bring your sources, explanations, notes and practice together on one learning canvas. Ask questions, explore ideas and learn at your own pace.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://digrabbithole.com/">
<meta property="og:site_name" content="Rabbit Hole">
<meta property="og:image" content="https://digrabbithole.com/static/rabbit-hole-white-on-black-256.png">
<meta property="og:image:width" content="256">
<meta property="og:image:height" content="256">
<meta property="og:image:alt" content="The Rabbit Hole logo: white concentric rings on a black rounded square">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="Rabbit Hole: an adaptive learning canvas">
<meta name="twitter:description" content="Bring your sources, explanations, notes and practice together on one learning canvas. Ask questions, explore ideas and learn at your own pace.">
<meta name="twitter:image" content="https://digrabbithole.com/static/rabbit-hole-white-on-black-256.png">
```

They sit right after `<title>Rabbit Hole</title>`. The title and description copy is the owner's, used exactly. **The `og:image:alt` text is the lead's wording; the order gave no copy for it.**

## The picture: a deviation from the order's file list, and why

The order named `packages/web/public/icon-1024.png` (and icon-512, icon-2000) as the logo files. **I looked at them: icon-1024.png, icon-1024-white.png and the other `icon-*` PNGs show a cloud inside a rounded square. That is not the Rabbit Hole mark.** The mark (concentric rings) is `public/landing/rabbit-hole-mark.svg`, and as PNG:

| file | size | note |
|---|---|---|
| public/static/rabbit-hole-white-on-black-256.png | 256 x 256, RGBA, 13,917 bytes | the mark in white on black with rounded corners; the PNG the app's canvas chat button already uses (AdaptiveCanvas.jsx, 2x of the 128 version) |
| public/landing/apple-touch-icon-v1.png | 180 x 180 | the mark; below the 200 px floor LinkedIn and Facebook document, so not used |
| public/icon-1024.png and the other icon-* | 16 to 2000 | a cloud icon |

**Used: https://digrabbithole.com/static/rabbit-hole-white-on-black-256.png.** No new artwork was made. If the owner wants the cloud icon anyway, it is a one-line change.

## The built landing page's head

Quoted from `packages/web/dist-dev/design/rabbit-hole-hero.html`, the file the production worker bundles (`dev-worker.js` imports `./dist-dev/design/rabbit-hole-hero.html`; production's wrangler config points the assets at `./dist-dev`). The 14 tags above are there verbatim, after `<title>Rabbit Hole</title>` and before the icon links, then Vite's own script, modulepreload and stylesheet tags after the fonts link. The whole built head is in `built-head.html` beside this report.

## How the build was checked to serve the image at that address

- The build output has the file: `dist-dev/static/rabbit-hole-white-on-black-256.png` and `dist/static/...`, both 13,917 bytes, byte-identical to `public/static/` (`cmp`).
- The worker serves `/static/*` from the assets binding before anything else (`dev-worker.js`: `path.startsWith('/static/') ... return env.ASSETS.fetch(req)`), and `app-worker.js` reuses that worker. The production wrangler config has `"assets": { "directory": "./dist-dev", "binding": "ASSETS", "run_worker_first": true }`. The app's own chat button already loads this PNG for signed-out and signed-in users from the same path.
- **On the preview clone** (a dev worker, not production): `GET https://rabbit-hole-web-dev-r181-landing.tryrabbithole.workers.dev/static/rabbit-hole-white-on-black-256.png` returned **HTTP 200, image/png, 13,917 bytes**, and `GET /` returned 200 text/html with the og:image tags in it.
- **Not checked:** the address on digrabbithole.com itself. The lead does not read production. That check is LinkedIn's Post Inspector after the release (below), which fetches the image.

## Test

`packages/web/src/landing/landing-link-preview.test.mjs`, two assertions in one file: the head carries exactly the copy above (each tag exactly once, the tab title unchanged), and `og:image` is an absolute https PNG that the site serves, with its declared width and height equal to the file's own (read from the PNG header).

- On the source: 2 of 2 pass; against the old head 2 of 2 fail (no description tag; no image width). Both run before the commit.
- On the build's own output (`LANDING_BUILD=packages/web/dist-dev`), as the release smoke runs it: 2 of 2 pass.
- The release preview: build exit 0; affected tests 6 files, all pass; smoke (this test, `public-pages-build.test.mjs`, `scripts/mvp-fast-path.test.mjs`: 30 + 2 tests; then the same test on the build) exit 0; clone deployed and serving the new entry script.

## CI (information, bypassed by MVP policy)

Branch push runs, read at 10:50 AM PT: **fast-e2e 48850179907 success, but it selected one check only, `docs-removed` (4 of 4 passed)**. No check looks at the head's meta tags, so this run says nothing about them; the new unit test and the build-output test are the evidence. **verify 48850179928 was still running** and was not read.

## For the owner

1. Run `C:\s\spec\release-queue\release-181-landing-link-preview.cmd`. Its check step sends one real request per provider step of the Explain chain (about US$0.01), as every release launcher does; on release 178 that smoke stopped the first attempt on one cut-off reply. It is not related to this change. The launcher says how to skip it if a provider is down.
2. **After the release, run https://digrabbithole.com through LinkedIn's Post Inspector once** (LinkedIn caches the old card). Look at: the title, the description, and the picture (a small square: the image is 256 x 256, so LinkedIn shows a small thumbnail beside the text, not a wide banner).

## Not checked, and risks

- Nothing was looked at in a browser, in LinkedIn, Slack or X. How each shows a 256 x 256 square (a small card with the mark on the left) is from their documented minimums, not seen.
- The mark PNG has an alpha channel and rounded corners; if the corners are transparent, a platform may draw them white or black. Not looked at on any platform.
- If main moves before the owner runs the launcher, the check stops ("does not fast-forward") and the candidate needs a rebase and a new preview.
