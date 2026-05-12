<img src="/public/cover.jpg" alt="Cover image representing Nim, a personal website template" width="100%" />

Nim is a free and open-source personal website template built with Next.js 15, React 19, Tailwind CSS v4, and Motion. Designed for developers, designers, and founders, it combines minimalism with delightful animated components powered by [Motion-Primitives](https://motion-primitives.com).

Live demo: [https://nim-fawn.vercel.app](https://nim-fawn.vercel.app)

## Features

- Minimal one-page portfolio layout.
- Blog support with MDX.
- Responsive and accessible design.
- Easy to use
- [Motion-Primitives](https://motion-primitives.com) for animated components.

## Getting Started

For detailed setup instructions, refer to the [Installation Guide](./INSTALLATION.md).

```bash
git clone https://github.com/ibelick/nim.git
cd nim
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Portfolio setup notes

This repository is based on the original Nim template from
[ibelick/nim](https://github.com/ibelick/nim). The site now contains Mbasa
Sishuba's minimal Digital Project Manager profile while keeping the Nim visual
system, MDX setup, Tailwind configuration, and Motion-Primitives components
intact.

### Install dependencies

Use npm because the template includes `package-lock.json`.

```bash
npm ci
```

For dependency changes, use npm and keep `package-lock.json` committed.

### Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build

```bash
npm run build
```

Optional local checks:

```bash
npm run lint
npx tsc --noEmit
npx prettier --check .
```

### Deploy on Vercel

1. Push this repository to GitHub.
2. Import the repository in Vercel.
3. Keep the default Vercel framework preset for Next.js.
4. Use `npm ci` for install and `npm run build` for the build command.
5. If the production domain changes, update `app/layout.tsx` and
   `lib/constants.ts`.

No analytics, CMS, database, email service, auth, or external API integration is
configured yet.

### Where to edit content later

- `app/data.ts` is the main content file for selected project cards, project
  cover media URLs, experience items, note links, contact links, and email.
- `app/header.tsx` contains the displayed name and short role line.
- `app/page.tsx` contains the home page intro copy and current section order:
  intro, selected projects, work experience, notes, and connect.
- `app/projects/*/page.mdx` contains selected project detail pages. The project
  pages reuse the same detail layout as blog posts through `app/projects/layout.tsx`.
- `app/blog/*/page.mdx` contains MDX notes. Keep this structure to preserve the
  notes/blog functionality.
- `mdx-components.tsx` defines shared MDX rendering helpers, including the
  current `Cover` component.
- `app/layout.tsx` contains root metadata, fonts, theme provider setup, and the
  page shell.
- `app/favicon.ico`, `app/robots.ts`, and `app/sitemap.ts` cover the basic SEO
  files.

## Contributing

Contributions are welcome! Feel free to open issues or submit pull requests to improve Nim.

## Deployment

You can deploy your site to any hosting platform that supports Next.js. For the easiest deployment experience, consider using Vercel:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fibelick%2Fnim&env=NEXT_PUBLIC_SITE_URL&project-name=nim&repository-name=nim&redirect-url=https%3A%2F%2Ftwitter.com%2Fibelick&demo-title=Nim&demo-description=Nim%20is%20a%20free%20and%20open-source%20minimal%20personal%20website%20template%20built%20with%20Next.js%2015%2C%20React%2019%2C%20and%20Motion-Primitives.&demo-url=https%3A%2F%2Fnim.vercel.app&demo-image=https%3A%2F%2Fraw.githubusercontent.com%2Fibelick%2Fnim%2Frefs%2Fheads%2Fmain%2F.github%2Fassets%2Freadme.png&teamSlug=ibelick)

## About

Nim is designed to make personal branding effortless and beautiful. If you enjoy it, consider sharing it and exploring [Motion-Primitives Pro](https://pro.motion-primitives.com/).
