# GDD Editor — Implementation Plan

A local, visual, Milanote-style editor for **Game Design Documents**. Each game is a _project_;
inside a project, each GDD section is a freeform canvas board with cards, structured fields,
sub-boards and arrows. Everything is stored as plain files in this repo and exports to clean
Markdown (one big `GDD.md` or one file per section).

_Plan date: 2026-12-18 · Status: **implemented** (phases 0–9 done, 2026-12-18). See §13 for where the
build deviated from this plan._

---

## 1. Decisions (from the interview)

| Topic             | Decision                                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack             | **SvelteKit (Svelte 5, runes) + TypeScript + Vite**, full-stack: UI pages + `+server.ts` API routes that read/write disk                                          |
| Runtime           | Node.js LTS installed per-user via **nvm** (SteamOS root FS is read-only; no Node present today)                                                                  |
| Launch            | Local web page: `npm run dev` (development) / `npm run build && npm start` (daily use) → `http://localhost:5173` / `:3000`, bound to `127.0.0.1` only             |
| Users             | Single user, single machine. No accounts, no sync                                                                                                                 |
| Canvas engine     | **Svelte Flow (`@xyflow/svelte` 1.x)** — pan/zoom, drag, resize, selection, minimap, edges. Each card type = custom node component                                |
| Rich text         | **Tiptap 3** (framework-agnostic core, mounted by a small in-house Svelte wrapper). Stored as Tiptap JSON; **own Markdown serializer** (avoids Tiptap Pro export) |
| Data location     | `projects/<slug>/` inside this repo; images/audio copied into `projects/<slug>/assets/`                                                                           |
| Section layout    | **One board per section**, sidebar navigation                                                                                                                     |
| Sections          | 9 defaults, **customizable** (rename, reorder, hide, add custom)                                                                                                  |
| Section structure | **Hybrid**: per-section structured fields (pinned "Brief" panel) + freeform canvas                                                                                |
| Nesting           | **Sub-boards** (board card opens a child canvas, breadcrumbs)                                                                                                     |
| Card types (v1)   | Note, Heading, Image, Checklist, Table, Link, Color swatch, Column, Arrows (edges), Board (sub-board), Audio                                                      |
| Saving            | **Autosave** (debounced) + **undo/redo** (per session) + "Saved / Saving… / Error" indicator                                                                      |
| Export order      | **Reading order + override** via an Outline panel (drag to reorder, toggle exclude)                                                                               |
| Export target     | **Disk** (`projects/<slug>/export/`) **+ zip download**                                                                                                           |
| Arrows in export  | **Mermaid flowchart** block + plain-text fallback list                                                                                                            |
| Export extras     | **Table of contents**, **live Markdown preview** pane                                                                                                             |
| Theme             | Light + dark toggle (default follows system)                                                                                                                      |
| Input             | Mouse + keyboard first (shortcuts, right-click menus, wheel zoom)                                                                                                 |
| Extra scope       | **Search across project**; **duplicate / archive / rename / delete projects**, cover image                                                                        |
| Not in v1         | Snapshots/version history, genre templates, Markdown import, touch optimisation, YAML front matter                                                                |
| Dev setup         | `git init`, **Vitest unit tests** (model, storage, exporter); UI tested manually                                                                                  |

---

## 2. Architecture overview

```
 Browser (Svelte 5 SPA-ish pages)                       Node (SvelteKit server)
 ┌─────────────────────────────────────┐   fetch JSON  ┌──────────────────────────────┐
 │ Projects home  ─┐                   │ ────────────► │ /api/projects/...  +server.ts│
 │ Project shell   ├─ stores (runes)   │               │   lib/server/storage.ts      │
 │  Sidebar/Crumbs │   board, history, │ ◄──────────── │   lib/server/assets.ts       │
 │  Canvas (Flow)  │   autosave, theme │               │   lib/server/search.ts       │
 │  Brief panel    │                   │               │   lib/server/exportWriter.ts │
 │  Outline/Preview┘                   │               └──────────────┬───────────────┘
 │        ▲  lib/export/* (pure, shared both sides)  ◄────────────────┘
 └────────┴────────────────────────────┘                    reads/writes
                                                   projects/<slug>/{project.json, boards/, assets/, export/}
```

Key principle: **`src/lib/export/` is pure, isomorphic TypeScript** (no DOM, no fs). The live
preview (browser) and the disk/zip export (server) call the same functions, so preview == export.

---

## 3. Repository layout

````
gdd-editor/
├─ package.json · vite.config.ts · tsconfig.json · .gitignore · README.md
├─ .claude/plans/gdd-editor-implementation-plan.md
├─ projects/                         # user data (see §4)
├─ src/
│  ├─ app.html · app.css             # CSS variables for light/dark themes
│  ├─ lib/
│  │  ├─ model/
│  │  │  ├─ types.ts                 # Project, Section, Board, Card(union), Edge, FieldDef, FieldValue
│  │  │  ├─ sections.ts              # 9 default sections + their field schemas (§5)
│  │  │  ├─ factory.ts               # createProject(), createBoard(), createCard(type, pos)
│  │  │  ├─ ids.ts · slug.ts         # nanoid-style ids, slugify + uniqueness
│  │  │  └─ migrate.ts               # schemaVersion upgrades (start at 1)
│  │  ├─ export/                     # PURE — shared client/server
│  │  │  ├─ ordering.ts              # reading-order algorithm + outline overrides
│  │  │  ├─ tiptapToMarkdown.ts      # Tiptap JSON → GFM
│  │  │  ├─ cardToMarkdown.ts        # per card type
│  │  │  ├─ fieldsToMarkdown.ts      # Brief panel fields
│  │  │  ├─ mermaid.ts               # edges → ```mermaid flowchart + text fallback
│  │  │  ├─ toc.ts · escape.ts
│  │  │  └─ gdd.ts                   # buildSingle(project, boards) / buildMulti(...) → {files: [{path, content}], assets: [...]}
│  │  ├─ server/                     # Node only (fs)
│  │  │  ├─ paths.ts                 # DATA_DIR, safe path join, slug/id validation (no traversal)
│  │  │  ├─ storage.ts               # list/read/write projects & boards, atomic writes, duplicate/archive/delete
│  │  │  ├─ assets.ts                # upload (mime allowlist, size cap, sha256 file names), serve
│  │  │  ├─ search.ts                # text extraction + matching across boards
│  │  │  ├─ exportWriter.ts          # writes export/ folder, copies referenced assets
│  │  │  └─ zip.ts                   # fflate zip stream
│  │  ├─ stores/
│  │  │  ├─ project.svelte.ts        # current project + sections
│  │  │  ├─ board.svelte.ts          # current board (nodes/edges/fields/outline), mutations
│  │  │  ├─ history.svelte.ts        # undo/redo stacks (snapshot-based, coalesced)
│  │  │  ├─ autosave.svelte.ts       # debounce, flush on hide/unload, status
│  │  │  └─ theme.svelte.ts
│  │  └─ components/
│  │     ├─ layout/   TopBar, Sidebar (section list, drag reorder), Breadcrumbs, SaveIndicator, ThemeToggle
│  │     ├─ home/     ProjectGrid, ProjectCard, NewProjectDialog, ConfirmDialog
│  │     ├─ canvas/   Canvas.svelte (SvelteFlow), CardToolbar (left rail), ContextMenu, CardFrame (shared chrome: color, resize, menu)
│  │     ├─ cards/    NoteCard, HeadingCard, ImageCard, AudioCard, ChecklistCard, TableCard,
│  │     │            LinkCard, SwatchCard, ColumnCard, BoardCard, RichText (Tiptap wrapper)
│  │     ├─ fields/   BriefPanel + editors: TextField, LongTextField, TagsField, ListField,
│  │     │            ChecklistField, TableField, SwatchField
│  │     ├─ export/   OutlinePanel, PreviewPane, ExportDialog
│  │     └─ search/   SearchPalette (Ctrl+K)
│  └─ routes/
│     ├─ +page.svelte                              # Projects home
│     ├─ p/[slug]/+layout.svelte / +layout.ts      # project shell (sidebar, top bar), loads project.json
│     ├─ p/[slug]/+page.ts                         # redirect → first visible section board
│     ├─ p/[slug]/b/[boardId]/+page.svelte / .ts   # board editor
│     └─ api/  (see §7)
└─ tests/ (or co-located *.test.ts)               # Vitest
````

---

## 4. On-disk data format

```
projects/
└─ game-a/
   ├─ project.json
   ├─ boards/
   │  ├─ overview.json          # section root boards use the section id as board id
   │  ├─ core-loop.json
   │  ├─ characters.json
   │  └─ b_8f3k2q.json          # sub-board (e.g. "Hero"), parentBoardId = "characters"
   ├─ assets/
   │  ├─ 3fa9c1e2d4.png         # sha256-prefix names → automatic de-dupe
   │  └─ 77be01aa90.ogg
   └─ export/                   # generated; safe to delete
      ├─ GDD.md
      ├─ README.md  + sections/01-overview.md … (multi mode)
      └─ assets/ (only referenced files)
```

Split into one file per board so writes are small, diffs are readable, and a corrupt write can't
take down the whole project. All writes are **atomic** (write `*.tmp` → `rename`).

### `project.json`

```jsonc
{
	"schemaVersion": 1,
	"id": "p_x1y2z3",
	"slug": "game-a",
	"name": "Game A",
	"createdAt": "2026-12-18T10:00:00Z",
	"updatedAt": "2026-12-18T10:05:00Z",
	"archived": false,
	"cover": "assets/3fa9c1e2d4.png", // optional
	"sections": [
		{
			"id": "overview",
			"title": "Overview",
			"kind": "overview",
			"icon": "compass",
			"hidden": false
		},
		{
			"id": "core-loop",
			"title": "Core loop",
			"kind": "core-loop",
			"icon": "repeat",
			"hidden": false
		}
		// … 9 defaults; custom ones have "kind": "custom"
	]
}
```

### `boards/<id>.json`

```jsonc
{
	"schemaVersion": 1,
	"id": "characters",
	"title": "Characters",
	"sectionId": "characters",
	"parentBoardId": null, // set for sub-boards
	"revision": 42, // incremented per save; used for stale-write guard
	"viewport": { "x": 0, "y": 0, "zoom": 1 },
	"fields": { "protagonist": { "type": "longtext", "doc": {/* tiptap json */} } },
	"cards": [/* Card[] */],
	"edges": [{ "id": "e_1", "source": "c_a", "target": "c_b", "label": "unlocks", "arrow": "end" }],
	"outline": { "order": ["c_b", "c_a"], "excluded": ["c_z"] } // export overrides; missing ids fall back to reading order
}
```

### Card (discriminated union on `type`)

Common: `id, type, x, y, w, h, z, color?, columnId?, columnIndex?`

| type        | `data`                                                                                                                       |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `note`      | `{ doc: TiptapJSON }` (paragraphs, headings h3–h4, bold/italic/strike/code, lists, task list, links, blockquote, code block) |
| `heading`   | `{ text, level: 1 \| 2 }`                                                                                                    |
| `image`     | `{ src: "assets/…", caption?, alt? }`                                                                                        |
| `audio`     | `{ src: "assets/…", caption? }`                                                                                              |
| `checklist` | `{ title?, items: [{ id, text, done }] }`                                                                                    |
| `table`     | `{ title?, columns: string[], rows: string[][] }`                                                                            |
| `link`      | `{ url, title?, description? }` (no auto-fetch of metadata in v1)                                                            |
| `swatch`    | `{ title?, colors: [{ hex, name? }] }`                                                                                       |
| `column`    | `{ title }` — children reference it via `columnId` + `columnIndex`                                                           |
| `board`     | `{ boardId, title }` — opens a sub-board                                                                                     |

---

## 5. Default sections & structured fields ("Brief" panel)

Field types: `text`, `longtext` (Tiptap), `tags`, `list` (ordered strings), `checklist`, `table`, `swatches`.
The Brief panel is a collapsible panel docked to the right of the canvas; it is always exported
first in a section, in schema order, skipping empty fields.

| Section            | Fields                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**       | Working title (text) · Elevator pitch (longtext) · Genre (tags) · Platforms (tags) · Target audience (longtext) · Comparable games (list) · Unique selling points (list) · Tone / mood (tags) |
| **Core loop**      | Loop in one sentence (text) · Loop steps (list) · Session length (text) · Player motivation & rewards (longtext)                                                                              |
| **Mechanics**      | Rules (longtext) · Systems (list) · Win conditions (list) · Lose / fail conditions (list) · Progression & economy (longtext)                                                                  |
| **Controls**       | Devices (tags: Keyboard & mouse, Gamepad, Touch …) · Control map (table: Action · Keyboard/Mouse · Gamepad · Touch) · Accessibility & remapping (longtext)                                    |
| **World & levels** | Setting (longtext) · Level list (table: Level · Goal · New mechanic · Difficulty) · Progression structure (longtext)                                                                          |
| **Characters**     | Player character (longtext) · NPCs (table: Name · Role · Notes) · Enemies (table: Name · Behaviour · Threat)                                                                                  |
| **Art & audio**    | Art style (longtext) · Palette (swatches) · Visual references (list) · Music (longtext) · Sound effects (longtext) · Mood keywords (tags)                                                     |
| **UI**             | Menus (list) · HUD elements (list) · Screen flow (longtext) · UX principles (list)                                                                                                            |
| **Scope & plan**   | Must-haves (checklist) · Nice-to-haves (checklist) · Out of scope (list) · Milestones (table: Milestone · Target date · Deliverables · Status) · Risks (list)                                 |
| _Custom section_   | Summary (longtext)                                                                                                                                                                            |

Sub-boards have no Brief panel in v1 (just a title + canvas).

---

## 6. Editor UX (canvas)

- **Left rail toolbar** (Milanote-style): drag a card type onto the canvas, or click to add at viewport centre.
  Order: Note, Heading, Checklist, Table, Image, Audio, Link, Swatch, Column, Board.
- **Canvas**: wheel = zoom, Space+drag / middle-drag = pan, drag empty area = marquee select, minimap + zoom controls bottom-right, snap-to-grid (toggle).
- **Cards**: drag to move, resize handles, colour tag, right-click menu (duplicate, bring to front/back, colour, exclude from export, delete).
  Text editing uses Svelte Flow's `nodrag` / `nowheel` classes inside editors so typing/scrolling don't move the canvas.
- **Arrows**: hover a card → connection handles on 4 sides; drag to another card. Click an edge to label it / delete it. Arrowhead on target.
- **Columns**: drop a card onto a column → it snaps into a vertical stack (`columnId`, `columnIndex`); drag out to free it. Column height auto-grows.
  (Implemented as a Svelte Flow parent node with an auto-stack layout function, not free child positioning.)
- **Sub-boards**: Board card shows title + count of cards; double-click opens `/p/<slug>/b/<boardId>`; breadcrumbs show `Characters › Hero`.
  Deleting a Board card asks to confirm and deletes the sub-board (recursively) on disk.
- **Files**: drop image/audio files onto canvas → upload → Image/Audio card at the drop point. Paste image from clipboard → Image card.
- **Copy/paste cards** within and across boards (in-app clipboard; images keep asset refs).
- **Shortcuts**: `Ctrl+Z` / `Ctrl+Shift+Z` (or `Ctrl+Y`) undo/redo · `Del` delete · `Ctrl+D` duplicate · `Ctrl+C/V` · `Ctrl+A` select all ·
  `Ctrl+K` search · `Ctrl+E` export · `Ctrl+\` toggle Brief panel · `Ctrl+P` toggle preview · `N` new note at cursor · `Esc` deselect / exit edit · `0` fit view.
- **Undo/redo**: snapshot-based history of the board document (`cards`, `edges`, `fields`, `outline`), coalescing rapid
  changes (typing, dragging) into one step, cap 100 steps, per board, session-only.
- **Autosave**: 800 ms debounce after last change, also flush on route change / `visibilitychange` / `beforeunload`.
  `PUT` includes `revision`; server rejects stale revisions with 409 (protects against two open tabs) → UI shows a "reload" banner.
- **Theme**: CSS custom properties with `[data-theme=light|dark]`; Svelte Flow `colorMode` wired to it; choice persisted in `localStorage`.

### Projects home (`/`)

Grid of project cards (cover image or generated colour tile, name, last edited). Actions: New, Open, Rename,
Duplicate (copies whole folder with new slug/id), Archive / Unarchive (archived shown in a collapsed group), Delete
(confirm by typing the name), Set cover (from project assets).

### Search (`Ctrl+K`)

Server-side scan of the current project's boards: extracts plain text from fields, Tiptap docs, checklist items,
table cells, link titles, captions, column/board titles. Results show section › board, card type and a snippet;
choosing one navigates to the board, selects the card and centres the view on it.

---

## 7. API (SvelteKit `+server.ts` routes)

| Method & path                                                       | Purpose                                                                                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/projects`                                                 | List projects (name, slug, updatedAt, archived, cover)                                                                          |
| `POST /api/projects`                                                | Create `{ name }` → scaffolds folder, `project.json`, 9 section boards                                                          |
| `GET / PATCH / DELETE /api/projects/[slug]`                         | Read / update (name, sections, archived, cover) / delete                                                                        |
| `POST /api/projects/[slug]/duplicate`                               | Copy project to a new slug                                                                                                      |
| `GET / PUT / DELETE /api/projects/[slug]/boards/[boardId]`          | Board read / save (with revision check) / delete (recursive)                                                                    |
| `POST /api/projects/[slug]/boards`                                  | Create sub-board `{ parentBoardId, title }`                                                                                     |
| `POST /api/projects/[slug]/assets`                                  | Multipart upload → `{ src }`. Allowlist: png, jpg, webp, gif, svg (sanitised or served as attachment), mp3, ogg, wav. Max 25 MB |
| `GET /api/projects/[slug]/assets/[file]`                            | Serve asset with correct content-type and caching                                                                               |
| `GET /api/projects/[slug]/search?q=`                                | Search results                                                                                                                  |
| `GET /api/projects/[slug]/export/preview?mode=single\|multi&board=` | Markdown text for the preview pane                                                                                              |
| `POST /api/projects/[slug]/export`                                  | Write export to `projects/<slug>/export/` → list of written files                                                               |
| `GET /api/projects/[slug]/export.zip?mode=single\|multi`            | Download zip (same content as disk export)                                                                                      |

Safety: server listens on `127.0.0.1`; every slug/boardId/filename validated against `^[a-z0-9][a-z0-9-_]*$`
(assets also by extension) and resolved paths must stay under `DATA_DIR`.

---

## 8. Markdown export spec

### Ordering (`ordering.ts`)

1. Brief fields first (schema order, empty ones skipped).
2. Cards in **reading order**: sort by top edge; cards whose vertical ranges overlap substantially with the current row
   form one row, ordered left → right. Column children are emitted inside their column (by `columnIndex`), not independently.
3. Apply `outline.order` overrides (listed ids first in that order, then the rest in reading order); drop `outline.excluded` and cards flagged excluded.
4. Board cards recurse into sub-boards as nested headings (depth capped at `######`; deeper levels become bold labels).

### Card → Markdown

| Card      | Output                                                                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Heading   | `### Text` (level 1) / `#### Text` (level 2), relative to the section depth                                                                                                                |
| Note      | GFM from Tiptap JSON (lists, `- [ ]` tasks, links, code, quotes)                                                                                                                           |
| Image     | `![alt](assets/file.png)` + `*caption*` line                                                                                                                                               |
| Audio     | `🔊 [caption or file name](assets/file.ogg)`                                                                                                                                               |
| Checklist | optional `**Title**` + `- [x] / - [ ]` items                                                                                                                                               |
| Table     | optional `**Title**` + GFM table (pipes escaped, empty cells allowed)                                                                                                                      |
| Link      | `- [Title](url) — description`                                                                                                                                                             |
| Swatch    | optional `**Title**` + `- ` `#hex` ` — name` per colour                                                                                                                                    |
| Column    | `#### Column title` + children                                                                                                                                                             |
| Board     | `### Board title` + sub-board content                                                                                                                                                      |
| Edges     | per connected component: ` ```mermaid ` `flowchart LR` block (node labels = card title / first line, quotes escaped, max 40 chars) followed by a fallback list `- Explore → Fight (label)` |

### Single file `export/GDD.md`

```markdown
# Game A — Game Design Document

_Last updated: 2026-12-18_

## Table of Contents

1. [Overview](#1-overview)
2. [Core loop](#2-core-loop)
   …

## 1. Overview

**Working title:** Game A
**Genre:** Roguelite, Action
**Platforms:** PC, Steam Deck

### Elevator pitch

A one-sentence hook…

### Notes

…cards in order…

## 2. Core loop

…
```

### Multi-file `export/`

```
README.md                 # title, date, TOC linking sections/*.md
sections/01-overview.md   # starts with "# Overview"; headings shifted up one level vs single mode
sections/02-core-loop.md
…
assets/…                  # only referenced assets; links rewritten to ../assets/… from sections/
```

Hidden sections are skipped. Export output is deterministic (same input → byte-identical output) so it diffs cleanly.

### Live preview

Right-side pane (toggle `Ctrl+P`) with tabs **Rendered** / **Markdown**, scoped to _this section_ or _whole GDD_.
Rendering: `marked` + `DOMPurify`; Mermaid blocks rendered by lazily-loaded `mermaid` (only when the pane is open).
Updates on autosave (debounced), computed client-side with the same `lib/export` functions.

### Outline panel

Lists the current board's exportable items in export order; drag to reorder (writes `outline.order`),
eye toggle to exclude, "Reset to reading order" button. Clicking an item focuses the card on the canvas.

---

## 9. Dependencies (verify latest versions at scaffold time)

| Package                                                                                                                                                        | Why                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@sveltejs/kit`, `svelte` 5, `vite`, `@sveltejs/adapter-node`, `typescript`                                                                                    | Framework. Note: recent SvelteKit (≥2.62 / 3.x) is configured in `vite.config.ts`, not `svelte.config.js` — follow current `npx sv create` output, not old tutorials |
| `@xyflow/svelte` (1.x)                                                                                                                                         | Canvas                                                                                                                                                               |
| `@tiptap/core`, `@tiptap/starter-kit`, `@tiptap/extension-task-list`, `@tiptap/extension-task-item`, `@tiptap/extension-link`, `@tiptap/extension-placeholder` | Rich text                                                                                                                                                            |
| `fflate`                                                                                                                                                       | Zip export                                                                                                                                                           |
| `marked`, `dompurify`, `mermaid` (lazy)                                                                                                                        | Preview rendering                                                                                                                                                    |
| `nanoid`                                                                                                                                                       | Ids                                                                                                                                                                  |
| `vitest`, `prettier`, `eslint` (+ svelte plugins)                                                                                                              | Dev                                                                                                                                                                  |

No database, no ORM, no CSS framework (hand-written CSS with variables; keeps the Milanote look under control).
Icons: `@lucide/svelte`.

**Scaffold facts (Phase 0, 2026-12-18):** Node 26.15 LTS via nvm 0.42 · SvelteKit 3.5 · Svelte 5.61 · Vite 8 ·
Vitest 5 · TypeScript 6. SvelteKit 3 uses the `#lib/*` subpath alias (not `$lib`) and `allowImportingTsExtensions`,
so imports are written with explicit `.ts` (`#lib/stores/theme.svelte.ts`). SSR is off (`src/routes/+layout.ts`).

---

## 10. Build phases

Each phase ends with a working app, passing `npm run check` + `npm test`, and a git commit.

### Phase 0 — Environment & scaffold

- Install nvm in `~/` and Node LTS (`nvm install --lts`); confirm `node -v`, `npm -v`.
- `npx sv create .` → SvelteKit minimal, TypeScript, Prettier, ESLint, Vitest; add `adapter-node`.
- `git init`, `.gitignore` (`node_modules/`, `.svelte-kit/`, `build/`, `projects/*/export/`; keep `projects/` tracked by default).
- Base CSS variables (light/dark), app shell placeholder, README with run instructions, `npm start` script binding `127.0.0.1`.
- ✅ `npm run dev` shows a page; `npm test` runs an example test.

### Phase 1 — Data model & storage

- `model/types.ts`, `sections.ts` (defaults + field schemas), `factory.ts`, `ids.ts`, `slug.ts`, `migrate.ts`.
- `server/paths.ts`, `storage.ts` (atomic write, CRUD, duplicate, archive, recursive board delete), `assets.ts`.
- API routes for projects, boards, assets.
- ✅ Unit tests: create project → 9 board files exist; save with stale revision → 409; path traversal rejected; duplicate produces new ids/slug; atomic write leaves no partial file.

### Phase 2 — Projects home

- Project grid, new/rename/duplicate/archive/delete dialogs, cover image, empty state.
- ✅ Can manage projects entirely from the UI; folders on disk reflect it.

### Phase 3 — Project shell & navigation

- `/p/[slug]` layout: top bar (project name, save indicator, theme toggle, search & export buttons), sidebar sections
  (drag reorder, rename inline, hide/show, add custom section, delete custom section), breadcrumbs, redirect to first section.
- Theme store + toggle.
- ✅ Navigate all 9 sections; section edits persist to `project.json`.

### Phase 4 — Canvas core

- Svelte Flow canvas with board store, viewport persistence, minimap, controls, grid snap.
- `CardFrame` shared chrome; **Note** (Tiptap wrapper) and **Heading** cards; left rail toolbar (click + drag-to-add); context menu;
  select/move/resize/delete/duplicate/copy/paste; keyboard shortcuts.
- History store (undo/redo with coalescing) + autosave store (debounce, flush, revision, error banner).
- ✅ Create notes, rearrange, reload page → identical board; undo/redo works for add/move/edit/delete.

### Phase 5 — Brief panel (structured fields)

- Field editors (text, longtext, tags, list, checklist, table, swatches) driven by `sections.ts`; collapsible panel.
- ✅ Every default section shows its fields; values persist and participate in undo.

### Phase 6 — Remaining content cards

- Image (upload button, drag-drop, clipboard paste, caption, lightbox on double-click), Audio (inline player),
  Checklist, Table (add/remove rows/cols, Tab navigation), Link, Swatch (colour picker + hex input).
- ✅ All card types creatable, editable, persisted; dropped files land in `assets/` de-duplicated.

### Phase 7 — Structure: arrows, columns, sub-boards

- Edges with handles, labels, delete; Column parent node with auto-stack; Board card + sub-board creation, routing,
  breadcrumbs, recursive delete with confirm.
- ✅ Build a core-loop diagram with arrows; group cards in a column; create "Characters › Hero" sub-board.

### Phase 8 — Markdown export

- `lib/export/*` pure modules: ordering, tiptapToMarkdown, card/field serializers, mermaid, TOC, single & multi builders.
- **Unit tests with golden files** (fixture project → expected `GDD.md` and `sections/*.md`), escaping edge cases
  (pipes in tables, quotes in mermaid labels, empty sections, deep nesting).
- Outline panel, live preview pane, Export dialog (mode single/multi; "Write to disk" + "Download zip"; shows written paths).
- ✅ Export of a sample "Game A" is clean, deterministic, renders correctly in a Markdown viewer incl. Mermaid.

### Phase 9 — Search & polish

- Search API + `Ctrl+K` palette with jump-to-card.
- Empty states / onboarding hints per section (e.g. ghost prompt cards), loading & error states, shortcut cheat-sheet (`?`),
  performance pass (100+ cards, large images: `loading="lazy"`, CSS-scaled thumbnails), README usage docs.
- ✅ Manual test pass on Brave and Firefox; search finds text in fields, notes, tables, sub-boards.

---

## 11. Risks & mitigations

| Risk                                                                                 | Mitigation                                                                                                                                      |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Tiptap editing inside a draggable Svelte Flow node (drag/zoom conflicts, focus loss) | `nodrag nowheel nopan` classes on editor, only mount editor on double-click / focus, render static HTML otherwise (also faster with many cards) |
| Column (parent node) behaviour in Svelte Flow is fiddly                              | Own auto-stack layout; prototype early in Phase 7; fallback: column renders children as an internal list                                        |
| Snapshot undo memory on big boards                                                   | Structural sharing via immutable updates + cap 100; snapshots exclude viewport                                                                  |
| Reading-order heuristic surprises                                                    | Outline panel override + preview pane make order visible and fixable                                                                            |
| Mermaid label syntax breakage                                                        | Escape/quote all labels; unit tests with special characters                                                                                     |
| Node not installed / SteamOS updates wiping system packages                          | nvm lives in `~/`, survives SteamOS updates                                                                                                     |
| Data loss                                                                            | Atomic writes, revision guard, projects folder can be git-tracked; snapshots feature is a v2 candidate                                          |

## 12. Later (v2 candidates)

Snapshots / version history · genre templates · Markdown import · YAML front matter · touch / Steam Deck screen
optimisation · PNG board snapshot in export · link preview metadata fetch · sketch/drawing card · desktop wrapper (Tauri).

## 13. Implementation notes (deviations from the plan)

Recorded at completion, 2026-12-18.

| Planned                                            | Built                                                                                                | Why                                                                                                                                                                                         |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@xyflow/svelte` 1.x                               | **2.1**                                                                                              | Current release at scaffold time; same bindable-nodes model plus a changeset API. `colorMode` is now `forceColorMode`.                                                                      |
| SvelteKit 2 / `$lib`                               | **SvelteKit 3.5**, `#lib/*` alias with explicit `.ts` imports                                        | What `sv create` generates now.                                                                                                                                                             |
| Viewport stored in board JSON                      | **localStorage per board**                                                                           | Panning would otherwise rewrite board files and create git noise. `viewport` stays in the schema but is unused.                                                                             |
| Separate Outline/Preview panels + Brief panel      | **One resizable right dock with tabs** (Brief · Outline · Preview)                                   | Less clutter; same shortcuts.                                                                                                                                                               |
| Column as Svelte Flow parent node                  | **Own pure layout** (`model/columns.ts`): stacked cards are ordinary nodes positioned by the column  | Simpler, testable, no parent-relative coordinates.                                                                                                                                          |
| Multipart uploads                                  | **Raw body** with the file's MIME type and `?name=`                                                  | SvelteKit rejects cross-site form posts; adapter-node assumes `https` without `ORIGIN`, so form posts from `http://` failed in production. All mutating calls are JSON for the same reason. |
| —                                                  | `BODY_SIZE_LIMIT=30M` in `npm start`                                                                 | adapter-node's default 512K blocked image uploads.                                                                                                                                          |
| Board cards copy/paste                             | **Skipped** with a notice                                                                            | A copy would share the sub-board and deleting either card would delete it. Deep-copying sub-boards is a v2 candidate.                                                                       |
| `window.prompt/confirm`                            | Promise-based app dialogs (`stores/dialogs.svelte.ts`)                                               | Consistent look; editors keep their state while a dialog is open.                                                                                                                           |
| HTML5 drag-and-drop for sidebar/outline reordering | **Pointer events**                                                                                   | Same UX, works the same everywhere, testable headlessly.                                                                                                                                    |
| Playwright smoke tests                             | Not added (per interview); UI verified manually through a headless Brave/CDP script outside the repo | —                                                                                                                                                                                           |

Test coverage: 62 unit tests (slug, factory, ids, storage, history, columns, export golden files for
both modes, escaping, rich text, ordering, Mermaid, anchors, search).
