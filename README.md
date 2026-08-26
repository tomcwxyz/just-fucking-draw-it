# Just F*cking Draw It

**Cartoons for things that should have been obvious in words.**

Just F*cking Draw It is a small, browser-only cartoon arranger for drawing organisational nonsense quickly. Pick a starting cartoon, change the words, move things around if you want to, then export or share it.

No accounts. No backend. No database. No AI button.

> Work in progress. The editor is mechanically functional; the current focus is expanding and refining the parametric cartoon language and starter compositions.

## What it does

- 17 starting points, including a blank canvas
- **Words** mode for changing copy without accidentally wrecking the composition
- **Move stuff** mode for arranging and editing cartoon objects
- parametric people: shirt, body, hair, expression, arm pose, chest text, size and flip
- semantic speech bubbles, whiteboards, cards, desks, laptops, robots and scene elements
- cream, punk and mono palettes
- undo / redo
- PNG and high-resolution PNG export
- editable SVG export
- copy image and native Web Share where supported
- compressed editable links stored entirely in the URL fragment
- local autosave and recent cartoons
- responsive desktop and mobile editing

## The important bit: the cartoon model

The current art engine (`assetSet: 3`) grew from an earlier Comic Studio prototype. Instead of treating every person as a fixed SVG asset, figures and core props are semantic, editable objects.

A person is data such as:

```json
{
  "type": "figure",
  "shirt": "green",
  "lower": "suit",
  "hair": "side",
  "expression": "smug",
  "arm": "point",
  "chest": "",
  "scale": 0.83,
  "flipX": false
}
```

The SVG is generated from those properties at render time. Selecting a person therefore exposes controls for the person rather than a generic image inspector. Speech bubbles, whiteboards, cards and other semantic objects follow the same idea.

Older fixed SVG asset sets are retained for backwards-compatible rendering of existing shared strips.

## Architecture

```text
Template / shared URL / local draft
               │
               ▼
            Strip v1
            assetSet 3
               │
      ┌────────┼─────────┐
      ▼        ▼         ▼
 parametric   fixed     text /
 comic kit    assets    shapes
      └────────┼─────────┘
               ▼
          SVG renderer
               │
      ┌────────┼─────────┐
      ▼        ▼         ▼
    editor    SVG       PNG
               │
          share/export
```

A few constraints are intentional:

1. A Strip is data.
2. SVG is the single rendering path.
3. Templates are data, not bespoke UI code.
4. The tool is a cartoon arranger, not miniature Illustrator.
5. Shared cartoon content lives after `#` in the URL and is not sent to the server.
6. Adding a new cartoon should mostly mean composition and drawing work, not application engineering.

## Starter cartoons

1. The Colleague
2. The Meeting
3. The Strategy
4. The Interview
5. The Pitch
6. The Standup
7. The Onboarding
8. The All-Hands
9. The Funding
10. The Wasteland
11. The Facepalm
12. The Efficiency Trap
13. The Pilot
14. The Procurement
15. The Rebrand
16. The Consultation
17. Blank canvas

The first eleven are reconstructed from the earlier parametric Comic Studio scenes. The later concepts use the same drawing grammar.

## Project structure

```text
.
├── index.html
├── styles.css
├── src/
│   ├── comic-kit.js       # parametric figures, expressions, arms, speech and props
│   ├── render.js          # Strip → SVG renderer
│   ├── model.js           # document model and version boundary
│   ├── main.js            # gallery and editor UI
│   ├── assets.js          # fixed asset sets retained for compatibility / extra props
│   ├── templates/         # data-only starter cartoons
│   ├── templates.js       # generated static template module
│   ├── share.js           # compressed fragment codec
│   ├── export.js          # SVG / PNG / clipboard / native share
│   └── persistence.js     # local drafts and recents
├── scripts/
│   ├── build.py
│   └── generate_v3_templates.py
└── tests/
    ├── share.mjs
    ├── smoke.py
    └── export_and_mobile.py
```

## Run locally

There are no runtime package dependencies.

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

Or with npm as a convenience wrapper:

```bash
npm run dev
```

## Build

The production build inlines the CSS and JavaScript into one static HTML file:

```bash
python3 scripts/build.py
```

or:

```bash
npm run build
```

Output:

```text
dist/index.html
```

The same static artefact can be served by Vercel, Cloudflare Pages, Caddy or any ordinary static web server.

## Tests

The share-codec test only needs Node:

```bash
npm run test:share
```

The browser tests use Python Playwright and Chromium:

```bash
npm run test:browser
```

They exercise the gallery, Words editing, parametric-person creation and contextual controls, mobile editing, and real PNG export.

## Sharing and privacy

Editable share links encode the Strip into a compressed, versioned URL fragment such as:

```text
#s1:...
```

URL fragments are not included in the HTTP request, so the server does not receive the cartoon text or document data simply because someone opens a shared link.

There is no hosted gallery or account system. Drafts and recent cartoons stay in the browser.

## Licensing

This repository uses two licences deliberately:

- **Application code:** Apache License 2.0 — see [`LICENSE`](./LICENSE)
- **Original illustration assets and starter templates:** Creative Commons Attribution 4.0 International (CC BY 4.0) — see [`ASSET-LICENCE.md`](./ASSET-LICENCE.md)

Suggested attribution for cartoons using the supplied illustration library:

> Made with Just F*cking Draw It · tomcw.xyz

User-authored words and user-supplied material remain the user's.

See [`NOTICE`](./NOTICE) for project attribution.
