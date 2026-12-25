# Mbasa Sishuba

Personal site of Mbasa Sishuba, Digital Project Manager. It runs on a single Cloudflare Worker and is edited in the browser at `/studio`.

## Editing the site

Go to `/studio` and sign in. No code needed.

- **Page**: name, role, photo, introduction, and every section. Add, reorder, hide or delete sections.
- **Notes**: write notes, add images, keep drafts.
- **Settings**: search description, share image, site address, project tools, backups, password.
- **History**: the last 30 published versions, any of which can be restored.

Click anything in the preview to jump to its field. Drafts save by themselves. Nothing changes on the site until you press Publish, and a publish can take about a minute to reach everywhere.

### Setting up or resetting the password

1. In Cloudflare, open the `mbasa-sishuba` Worker, then Settings, then Variables and Secrets. Set the secret `SETUP_CODE` to a new long random value.
2. Open `https://<your site>/studio#setup=<that value>` and choose a password.

Each code works once.

## Working on the code

```bash
npm install
```

```bash
npm run dev
```

The local editor is at `http://localhost:8787/studio#setup=local-setup` once `.dev.vars` contains `SETUP_CODE=local-setup`.

| Command          | What it does                             |
| ---------------- | ---------------------------------------- |
| `npm run dev`    | Local site and editor with local storage |
| `npm run check`  | Build and type check                     |
| `npm test`       | Tests for content, links and dates       |
| `npm run deploy` | Deploy from your machine                 |

Pushes to `main` deploy through Workers Builds.

## How it fits together

- `src/`: the Worker (Hono). Renders every page as HTML at the edge.
- `src/content.ts`: the content model and the starting content.
- `src/store.ts`: a Durable Object holding content, drafts, history and sign-in. Publishing copies content to KV, which is what visitors are served from.
- `client/`: about 3 kB of script for the public site, inlined. The command menu loads on first use.
- `studio/`: the editor (Preact). Visitors never download it.
- `scripts/build.mjs`: compiles CSS and scripts. Wrangler runs it for you.
