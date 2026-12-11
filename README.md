<div align="center">

# Todo for OpenCode (Rune)

<sub>A kanban task board per OpenCode project, in the titlebar, in the side drawer, and before your first session.</sub>

<a href="https://opencode.ai"><picture><source srcset="https://opencode.ai/brand/badges/opencode-built-with-a-dark-20.svg" media="(prefers-color-scheme: dark)"><source srcset="https://opencode.ai/brand/badges/opencode-built-with-a-light-20.svg" media="(prefers-color-scheme: light)"><img src="https://opencode.ai/brand/badges/opencode-built-with-a-light-20.svg" alt="Built with OpenCode" height="20"></picture></a>
<img src="https://img.shields.io/badge/engine-Rune-242424?style=flat-square&labelColor=161616" alt="Engine: Rune" height="20">
<img src="https://img.shields.io/badge/license-MIT-242424?style=flat-square&labelColor=161616" alt="License: MIT" height="20">
<img src="https://img.shields.io/badge/platform-Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-242424?style=flat-square&labelColor=161616" alt="Platforms: Windows, macOS, Linux" height="20">
</div>

![The Todo board open in the right drawer, next to a session](docs/kanban.png)

> **Concept**: Tasks that belong to the project you are working on, not to a chat.

Sessions come and go; the work behind them does not. Todo classifies every task by OpenCode
project, so the board follows the session you are routed to and keeps its cards across restarts.
It is a Psychoscript plugin for OpenCode (Rune): a folder of `plugin.toml`, `*.js` and locales,
with no dependencies and no build step.

---

## Features

| Feature | What it does |
| --- | --- |
| Three-column kanban | **To do**, **Doing** and **Done**, with a count per column and `n of m done` |
| Cards with detail | A title plus an optional description; drag to another column, use **‹** / **›**, or right-click for **Move to**, Edit and Delete |
| Project scoping | Follows the routed session, and merges the project ids OpenCode minted for the same folder |
| All projects | One board with every task, each labelled with its project |
| Works before a session | With no session open the board docks at the window's right edge; once a session starts it opens in the right drawer instead |
| Titlebar capsule | An icon plus the project's pending count at the trailing end of the titlebar, always visible |
| Three ways in | The capsule, `mod+shift+t`, `/todo`, and a sidebar entry when the app shows one |
| New tab row | Shows how many tasks are open and the command's shortcut |
| Narrow layouts | The three columns stack vertically in a small panel or the mobile drawer |
| Persistent | Saved in the plugin's `boards` store, scoped globally so it follows the project, not the window |

<p align="center"><img src="docs/kanban-panel.png" width="420" alt="The Todo board panel"></p>

---

## Install

The installer detects your OS and the Rune folder for your channel (dev, stable or beta),
downloads the latest release, and replaces the installed copy.

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/BarbarianTarkus/todo-rune/main/install.ps1 | iex
```

**macOS / Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/BarbarianTarkus/todo-rune/main/install.sh | sh
```

Re-run the same command to update. Rune asks you to trust the plugin the first time, and again
after every update, because trust is recorded per file hash. Restart Rune, or use
**Settings › Extensions › Plugins › Reload**.

<details>
<summary>Manual install</summary>

Copy the plugin folder into the Rune data directory:

| OS | Path |
| --- | --- |
| Windows | `%APPDATA%\rune-opencode\plugins\todo-rune` |
| macOS | `~/Library/Application Support/rune-opencode/plugins/todo-rune` |
| Linux | `${XDG_DATA_HOME:-~/.local/share}/rune-opencode/plugins/todo-rune` |

Stable and beta builds use `rune-opencode.stable` and `rune-opencode.beta` instead of
`rune-opencode`. Only `plugin.toml`, `init.js`, `model.js`, `locales/` and `LICENSE` need to be
there; the rest of the repository is ignored by the app.

</details>

<details>
<summary>Environment variables</summary>

| Variable | Effect |
| --- | --- |
| `RUNE_CHANNEL` | Force `dev`, `stable` or `beta` when the installer picks the wrong Rune folder |
| `RUNE_PLUGINS_DIR` | Install to a specific `plugins` directory instead of the detected one |

</details>

<details>
<summary>Try a checkout without installing</summary>

```powershell
opencode-desktop.exe --plugin-dir C:\path\to\todo-rune
```

A `--plugin-dir` plugin runs without a trust prompt for that launch.

</details>

---

## Usage

| Action | How |
| --- | --- |
| Open the board | Click **Todo** at the top-right of the titlebar, use the sidebar entry, press `mod+shift+t`, or run `/todo` |
| Add a task | Type a title and an optional description, then press Enter or **Add** |
| Move a task | Drag the card to another column, use **‹** / **›**, or right-click → **Move to** |
| Edit a task | Pencil button, then Enter to save — or right-click → **Edit** |
| Delete a task | Trash button, or right-click → **Delete** |
| Change project | The dropdown under the input, including **All projects** |

The capsule shows the number of *open* tasks (To do + Doing) for the project of the current session.
It updates as cards move.

---

## Development

```powershell
node --test model.test.js                    # model tests
opencode-desktop.exe --plugin-dir .          # run the plugin from this checkout
opencode-desktop.exe --plugin-index          # check the plugin's contributions
```

`model.js` is pure data: it has no host calls and is covered by `model.test.js`. `init.js` wires the
model to the host slots, panels, command and menu item.

```
plugin.toml                  manifest: id, contract, entry, store
init.js                      capsule, dock/panel board, launcher row, command, card rendering
model.js                     pure task/project model: add, move, update, remove, filters
model.test.js                node:test coverage for the model
locales/en.json, es.json     UI strings, plurals included
install.ps1, install.sh      installers for Windows and macOS/Linux
.github/workflows/release.yml  packages the archives for a version tag
```

The plugin targets contract `1.17`; see `AGENTS.md` for the conventions this repo follows.

---

## Releasing

Tag a version that matches `version` in `plugin.toml`, then push the tag:

```sh
git tag v0.3.0
git push origin v0.3.0
```

The workflow builds `todo-rune.zip` and `todo-rune.tar.gz` and attaches both to the GitHub
release. `install.ps1` and `install.sh` always fetch `releases/latest`, so a new tag is all an update
needs.

---

## Contributing

Fork, branch, and open a pull request. Before pushing, run the tests:

```sh
node --test model.test.js
node --check init.js
```

Keep the repository's structure: `model.js` stays free of host calls, UI strings go in `locales/`,
and the plugin must load with the contract declared in `plugin.toml`.

---

## License

MIT — BarbarianTarkus. See [LICENSE](LICENSE).
