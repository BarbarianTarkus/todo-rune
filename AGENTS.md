# todo-rune

TODO side panel for **OpenCode (Rune)**, built as a Psychoscript (Tier 1) JS
plugin. A plugin is a folder the host reads directly: `plugin.toml`, `.js`,
`locales/*.json`, `icons/*.svg`. Nothing else.

## Language
- Default to English for everything but the product's own UI text.
- Write code, identifiers, comments, test names, docs and commit messages in
  English.
- User-facing UI strings live in `locales/*.json` via `I18n.T(...)`; never
  hard-code them.

## Writing code
- The upstream docs and real plugins are the source of truth, not memory:
  `writing-a-plugin.md`, `api.md` and `plugins/{btw,usage,rune-ui}` under
  `https://github.com/anomalyco/opencode-rune/tree/dev`. Check them before using
  an API you have not seen in this repo.
- CommonJS only: `require(...)` / `module.exports`, never `import`/`export`.
- No build step, no native code, no new dependency. If it cannot ship as plain
  files in the plugin folder, it does not belong here.
- Keep `contract = "1.0"` unless a field you need is marked "Since 1.x" in
  `api.md`.
- State goes in a declared `[[stores]]` store; UI re-renders come from
  `ctx.CreateSignal()`. Never copy reactive service data into a local variable.
- `render` / `label` / `show` must be synchronous and must not mutate the node
  tree.
- Use semantic color tokens (`bg-base`, `text-weak`, `surface-1`, ...); `ui.hex()`
  only for literals.
- Make the smallest change that fully works, including the callers and fixtures
  it breaks.

## File size
- 150–300 lines: ideal for one module. Do not split further if it loses
  cohesion.
- 300–500: usual sweet spot, one clear responsibility.
- Over 500: look for natural split points (state, view, i18n, actions).
- Test: if you cannot describe what the file does in one sentence without
  joining unrelated tasks with "and", split it.

## Commits
- Atomic commits: one logical change per commit, describable in one sentence
  without "and".
- Only commit a working state: the plugin loads and the panel works.
- Messages in English, short and imperative.
- BEFORE any commit/reset/rebase: run `git status` and `git log`.

## Finishing a task
- Verify in the running app, not by reading the code:
  `opencode-desktop.exe --plugin-dir C:\Users\richv\Git\todo-rune`, then
  `/todo` (or the keybind) → panel opens and the change works.
- `opencode-desktop.exe --plugin-index` must list `todo-rune` with healthy
  state and the expected contributions.
- Report in the final message what you verified and how.
- Installing into `%APPDATA%\rune-opencode\plugins\todo-rune\` is a separate
  step: copying files triggers the trust prompt again (trust is per file hash).

## Gotchas that bite
- The host rejects ES module syntax.
- Firing the signal for a change nobody displays is wasted work; fire only when
  something visible changed.
- `view.Memo(key, version, fn)` skips JS on unchanged frames — include
  `changed.Version()` in `version` or the panel freezes.
- A plugin can read files, run programs and use the network.
