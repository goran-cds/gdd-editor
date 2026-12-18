# GDD Editor

A local, visual, Milanote-style editor for **game design documents**. Each game is a project with
boards for Overview, Core loop, Mechanics, Controls, World & levels, Characters, Art & audio, UI and
Scope & plan. Everything is stored as plain files in `projects/` and exports to clean Markdown.

See the implementation plan: [`.claude/plans/gdd-editor-implementation-plan.md`](.claude/plans/gdd-editor-implementation-plan.md).

## Requirements

- Node.js LTS (installed per-user with [nvm](https://github.com/nvm-sh/nvm)). On SteamOS, open a new
  terminal after installing nvm, or run `source ~/.bashrc`.

## Run

```sh
npm install          # first time only
npm run dev          # development, http://127.0.0.1:5173
```

Daily use (faster, production build):

```sh
npm run build
npm start            # http://127.0.0.1:3000
```

The server only listens on `127.0.0.1`, so it isn't reachable from other machines.

## Data

```
projects/<game-slug>/
  project.json     project name, sections
  boards/*.json    one file per board (section boards + sub-boards)
  assets/          images & audio you add
  export/          generated Markdown (git-ignored, safe to delete)
```

## Development

```sh
npm test             # unit tests (Vitest)
npm run check        # type check (svelte-check)
npm run lint         # prettier + eslint
npm run format       # auto-format
```

Conventions: imports from `src/lib` use the `#lib/...` alias with explicit `.ts` extensions
(e.g. `#lib/stores/theme.svelte.ts`). SSR is disabled; the UI is a client-side app and the
`src/routes/api/**` endpoints do all disk I/O.
