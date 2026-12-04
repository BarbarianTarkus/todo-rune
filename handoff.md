# Handoff — todo-rune

A TODO panel for **OpenCode (Rune)**, built as a Psychoscript (Tier 1) plugin.
Written 2026-12-04; all paths and API facts below were checked against the
installed app and the upstream docs at that date.

## Goal

`todo-rune`: a session side panel where the user keeps a checklist, toggles
items, and adds/removes tasks without leaving the session. Usable from a
command, a keybind, and `/todo`.

**Assumption to confirm before coding:** the list is *per session*, stored
with the session. If it should be global or per project, change the store
`scope` (see Decisions).

## Update 2026-12-04 - v0.2.0 kanban (this supersedes the checklist above)

The plugin is now a project-classified kanban board:

- One global store `boards` (scope `global`) holding `{ tasks: [...] }`;
  every task carries `project`, `projectName`, `status`, `text`, `id`,
  `created`. Pure helpers live in `model.js` and are covered by
  `node --test model.test.js`.
- A task's project key is `<serverId>:<projectId ?? directory>`; the project
  name is the last path segment of its directory.
- Panel: add field + project `ui.select` (current project by default, plus
  "All projects") + three columns (To do / Doing / Done) of cards with move
  back/forward, inline edit and delete.
- Sidebar button shows the pending (not done) count of the current project.

The checklist section below describes the first version and the API facts
that still hold (env, paths, plugin rules); the per-session `todos` store is
gone.

## Environment (verified)

| Thing | Path / value |
|---|---|
| App binary | `C:\Users\richv\AppData\Local\Programs\OpenCode Rune\opencode-desktop.exe` |
| Version | `0.0.0-dev-1391` (channel `dev`) |
| Data + config | `%APPDATA%\rune-opencode` = `C:\Users\richv\AppData\Roaming\rune-opencode` |
| Install target | `%APPDATA%\rune-opencode\plugins\todo-rune\` (the `plugins` folder does not exist yet) |
| Override target | `%APPDATA%\rune-opencode\plugins-override\todo-rune\` (only to shadow a built-in id) |
| Dev run | `opencode-desktop.exe --plugin-dir C:\Users\richv\Git\todo-rune` |
| Inspect | `opencode-desktop.exe --plugin-index` |
| Reload | saving a file (dev build), `--plugin-hot`, or Settings › Extensions › Plugins › Reload |

Upstream source of truth (read this, do not guess):

- `https://github.com/anomalyco/opencode-rune/blob/dev/crates/opencode-plugin-spec/docs/writing-a-plugin.md`
- `https://github.com/anomalyco/opencode-rune/blob/dev/crates/opencode-plugin-spec/docs/api.md`
- `https://github.com/anomalyco/opencode-rune/tree/dev/plugins` (real examples: `btw`, `usage`, `rune-ui`)
- `plugins/opencode.d.ts`, `plugins/types/*.d.ts`, `plugins/tsconfig.json`, `plugins/plugin.schema.json`

## Decisions

1. **Psychoscript JS plugin, not an `@opencode/plugin` V2 server plugin.** Only
   the former renders inside the Rune app; the V2 plugin API is the official
   OpenCode server/TUI/GUI one and never draws in Rune.
2. **Not a Rust feature crate (`features/*`).** A third-party plugin cannot
   add crates to the installed binary; JS is the supported extension point.
3. **CommonJS only.** `require(...)` / `module.exports`; no `import`/`export`.
4. **`contract = "1.0"`.** Any 1.x host runs a 1.0 plugin. Raise it only when a
   field you need was added later (api.md marks each with "Since 1.x").
5. **No native code, no build step.** A plugin is a folder of `.js`,
   `plugin.toml`, `locales/*.json`, `icons/*.svg` — nothing else is read.
6. **State in `Store`**, declared under `[[stores]]`; UI re-renders are driven
   by `ctx.CreateSignal()`.
7. **Id must not collide with a built-in**: `rune-ui`, `usage`, `btw`,
   `terminal`, `review`, `sources`, `file`, `debug`, etc.

## Layout to create

```
todo-rune/
  handoff.md          <- this file
  plugin.toml
  init.js             <- window half: command + panel
  locales/
    en.json
    es.json
  # types/ (optional) copied from upstream for tsc + IntelliSense
```

```toml
#:schema ../plugin.schema.json
id = "todo-rune"
name = "Todo"
version = "0.1.0"
contract = "1.0"
description = "A checklist in the session's side panel"
entry = "init.js"

[[stores]]
name = "todos"
scope = "session"
```

## API facts already verified

- `plugin.defineWindow((ctx) => { ... })` runs once per window; return nothing
  (or a cleanup) and register contributions with `ctx.Add*`.
- `ctx.AddCommand({ id, title, bind, slash: { name }, run })` — palette,
  keybind and slash command.
- `ctx.AddPanel({ id, title, description, icon, mobile, render })` — a tab in
  the session side region. `render(view, props) => UiNode | null`.
- `ctx.GetService("Layout")` → `.TogglePanel("main")`, `.OpenPanel`,
  `.ClosePanel`, `.PanelState(panelId, sessionId)`.
- `ctx.GetService("Store")` → `Store.Value(...)` / `Store.SessionValue(...)` for
  names declared in `[[stores]]`.
- `ctx.CreateSignal()` → `.Fire()`, `.Version()`, `.Connect(cb)`.
- `view.Memo(key, version, fn)` skips JS on unchanged frames; include
  `changed.Version()` in `version`.
- `view.Handler(fn)` wraps a press handler.
- UI builders: `ui.col/row/box/frame`, `ui.text`, `ui.title`, `ui.metric`,
  `ui.button`, `ui.field` + `ctx.CreateEditor`, `ui.virtualList` (0-based,
  virtualized — use it once the list can grow).
- Colors are semantic tokens (`"bg-base"`, `"text-weak"`, `"surface-1"`,
  `"status-danger"`); `ui.hex()` only for literals.
- `render`/`label`/`show` must be **synchronous** and must **not mutate** the
  node tree.

## Verification

1. `opencode-desktop.exe --plugin-dir C:\Users\richv\Git\todo-rune` — plugin
   runs without a trust prompt in this mode.
2. Open a session, run `/todo` (or the keybind) → panel opens and toggles.
3. `opencode-desktop.exe --plugin-index` → `todo-rune` listed, state healthy,
   contributions = command + panel.
4. Edit `init.js` while it runs → reload picks the change up (dev build).
5. Type check (optional): copy `plugins/opencode.d.ts`, `plugins/types/*.d.ts`
   and `plugins/tsconfig.json` from the repo into `types/`, adjust `include`,
   then `tsc --noEmit -p types/tsconfig.json`.
6. Install: copy the folder to
   `%APPDATA%\rune-opencode\plugins\todo-rune\`, relaunch, accept
   *Enable plugin "Todo"?*. Editing any file afterwards asks again (SHA-256
   trust).

## Next steps (in order)

1. Write `plugin.toml` + `init.js` with the command and an empty panel; verify
   it opens.
2. Add the todo model (`{ id, text, done }[]`) in the `todos` store and a
   `ui.field` + Add button.
3. Render the list with `ui.virtualList`; each row a toggle (`ui.button` or a
   control) + delete action; fire the signal on every change.
4. `/todo` slash command + `mod+shift+t` keybind.
5. i18n: `locales/en.json`, `locales/es.json`, `I18n.T(...)`.
6. Install into `%APPDATA%\rune-opencode\plugins\` and re-verify after the
   trust prompt.

## Open questions

- Per session, per project, or global list? (current assumption: per session)
- Should the agent be able to read/write the list (e.g. an MCP tool or a
  `serverSource`), or is it human-only? Not in v1.
- Empty state and keyboard navigation inside the panel: keep simple for v1.

## Gotchas that bite

- ES module syntax is rejected by the host's arch check.
- Copying reactive service data into a local variable kills automatic
  invalidation — notify with the signal instead.
- Redrawing for a cache fill nobody draws is wasted work; fire only when
  something displayed changed.
- A plugin can read files, run programs and use the network — the trust prompt
  is per file hash, not per plugin version.
