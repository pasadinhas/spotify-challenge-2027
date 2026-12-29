# spotify-challenge-2027

A web app built on the [Spotify Web API](https://developer.spotify.com/documentation/web-api).

> **Status:** early setup. The project skeleton is in place; the Spotify integration is not built yet.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack) with React 19
- [TypeScript](https://www.typescriptlang.org) in strict mode
- [Tailwind CSS v4](https://tailwindcss.com), configured in `src/app/globals.css`
- [shadcn/ui](https://ui.shadcn.com) components in `src/components/ui`
- [Biome](https://biomejs.dev) for linting and formatting
- [pnpm](https://pnpm.io) as the package manager

## Requirements

- Node.js 26 (see `.nvmrc`)
- pnpm 12 (`brew install pnpm`)

## Getting started

```sh
pnpm install
pnpm dev
```

Then open <http://localhost:3000>.

## Scripts

| Command       | What it does                              |
| ------------- | ----------------------------------------- |
| `pnpm dev`    | Start the dev server                      |
| `pnpm build`  | Build for production                      |
| `pnpm start`  | Serve the production build                |
| `pnpm lint`   | Check linting and formatting with Biome   |
| `pnpm format` | Fix formatting with Biome                 |
| `pnpm test`   | Run the tests once with Vitest            |
| `pnpm test:watch` | Run the tests in watch mode           |
| `pnpm typecheck` | Type-check the project with `tsc`      |

## Project structure

```
src/
  app/              Routes, layouts and global styles (App Router)
  components/ui/    shadcn/ui components
  lib/              Shared helpers
public/             Static assets
```

## Adding UI components

```sh
pnpm dlx shadcn@latest add <component>
```

Components are copied into `src/components/ui` and can be edited freely.

## Environment variables

Secrets go in `.env.local`, which is ignored by git. Never commit Spotify credentials.
Spotify app credentials come from the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).

## License

[MIT](LICENSE)
