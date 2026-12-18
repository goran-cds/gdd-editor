# GDD Editor

A local, visual, Milanote-style editor for **game design documents**. Each game is a project with
boards for Overview, Core loop, Mechanics, Controls, World & levels, Characters, Art & audio, UI and
Scope & plan. Everything is stored as plain files in `projects/` and exports to clean Markdown.

Implementation plan and design decisions:
[`.claude/plans/gdd-editor-implementation-plan.md`](.claude/plans/gdd-editor-implementation-plan.md).

## Requirements

- Node.js LTS, installed per-user with [nvm](https://github.com/nvm-sh/nvm) (on SteamOS the system
  disk is read-only, so this keeps Node in your home folder). After installing nvm, open a new
  terminal or run `source ~/.bashrc`.

## Run

```sh
npm install          # first time only
npm run build        # after pulling changes
npm start            # http://127.0.0.1:3000
```

For development with hot reload: `npm run dev` → http://127.0.0.1:5173.

The server only listens on `127.0.0.1`, so it isn't reachable from other machines.

## Using the editor

**Projects.** The home page lists your games. Use **New game**, or a card's **⋯** menu to rename,
duplicate, set a cover image (from images you've added), archive or delete.

**Sections.** The sidebar lists the GDD sections. Double-click to rename, drag to reorder, use **⋯**
to hide a section (it is then left out of exports) or delete a custom one. **Add section** creates
your own (e.g. Narrative, Monetization).

**Boards.** Each section is a freeform canvas:

- Double-click empty space for a note, or click/drag a card type from the left rail: note, heading,
  checklist, table, image, audio, link, colours, column, board.
- Double-click a card (or press Enter) to edit it; Esc or clicking away finishes.
- Drop or paste images and audio straight onto the canvas.
- Hover a card and drag one of its side dots to another card to draw an arrow. Right-click an arrow
  to label, reverse or delete it.
- Drop cards into a **column** to stack them; drag them out again to free them.
- A **board** card is a sub-board (e.g. one per character or level). Double-click to open it.
- Right-click for colour tags, duplicate, copy/cut/paste, z-order and delete. Ctrl+Z undoes.
- Press **?** for every shortcut.

**Right panel** (top bar buttons):

- **Brief**: a short form of the questions each section should answer (pitch, genre, platforms,
  control map, palette, milestones…). Answers open that section in the export, before the board's
  cards; empty ones are left out. An orange dot on the Brief button means none are answered yet.
- **Outline**: the order cards will appear in the export. It follows reading order (rows, top to
  bottom, left to right) until you drag items. The eye icon leaves a card out of the export.
- **Preview**: the exported Markdown for this board or the whole GDD, rendered (with diagrams) or raw.

**Search** with Ctrl+K finds text in every field and card, including sub-boards.

**Export** (Ctrl+E) produces either one `GDD.md` with a table of contents, or a `README.md` plus one
file per section. Write it to `projects/<game>/export/` or download a zip. Arrows become Mermaid
flowcharts (rendered by GitHub, Obsidian, VS Code…) with a plain-text list underneath.

Everything saves automatically; the indicator in the top bar shows the state.

## Data

```
projects/<game-slug>/
  project.json     project name, sections
  boards/*.json    one file per board (section boards and sub-boards)
  assets/          images & audio you add (named by content hash)
  export/          generated Markdown (git-ignored, replaced on each export)
```

The project folders are plain JSON, so they work well with git. The canvas position (pan/zoom) is
stored in the browser, not in the board files, so moving around doesn't create file changes.
Set `GDD_DATA_DIR` to keep projects somewhere else.

## Development

```sh
npm test             # unit tests (Vitest): model, storage, columns, history, export, search
npm run check        # type check (svelte-check)
npm run lint         # prettier + eslint
npm run format       # auto-format
```

Export output is covered by golden files in `src/lib/export/__golden__/`. After an intentional
change to the Markdown format, review the diff and update them with `npx vitest --run -u`.

Conventions:

- Imports from `src/lib` use the `#lib/...` alias with explicit `.ts` extensions
  (e.g. `#lib/stores/theme.svelte.ts`).
- SSR is disabled; the UI is a client-side app and `src/routes/api/**` does all disk I/O
  through `src/lib/server/storage.ts`.
- `src/lib/export/` is pure TypeScript shared by the live preview and the server export.
- All mutating API calls send JSON (DELETE included): SvelteKit's CSRF check rejects bodiless or
  form-encoded cross-site requests, and adapter-node assumes `https` without `ORIGIN`.
  Uploads send the raw file with its own content type.
