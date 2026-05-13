# Mbasa Sishuba

Minimal personal website for Mbasa Sishuba, a Digital Project Manager focused on content production, campaign delivery and cross-functional project coordination.

## Stack

- Next.js 15
- React 19
- Tailwind CSS v4
- MDX notes
- Motion-based UI components

## Install

Use npm because this project includes `package-lock.json`.

```bash
npm ci
```

## Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build

```bash
npm run build
```

Optional checks:

```bash
npm run lint
npx tsc --noEmit
npx prettier --check .
```

## Deploy

The production project is hosted on Vercel.

```bash
npx vercel@latest deploy --prod --yes
```

## Content Map

- Header name and role: `app/header.tsx`
- Home intro and section order: `app/page.tsx`
- Experience items: `WORK_EXPERIENCE` in `app/data.ts`
- Notes list: `BLOG_POSTS` in `app/data.ts`
- Note pages: `app/blog/*/page.mdx`
- Email and social links: `EMAIL` and `SOCIAL_LINKS` in `app/data.ts`
- Metadata: `app/layout.tsx`
- Production URL for robots and sitemap: `lib/constants.ts`
- Favicon: `app/favicon.ico`

No CMS, database, analytics, contact form or external API integration is configured.
