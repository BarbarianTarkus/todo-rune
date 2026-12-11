# todo-rune

A kanban TODO board for [OpenCode (Rune)](https://github.com/anomalyco/opencode-rune), as a Psychoscript plugin.

Tasks are classified by OpenCode project: the board follows the project of the session you are routed to, and you can switch to any other project, or to **All projects**, from the dropdown.

![The Todo board open in the side panel](docs/kanban.png)

## Features

- Kanban with three columns: **To do**, **Doing** and **Done**.
- One card per task with a title and an optional description. Drag a card to another column, use **‹** / **›**, or right-click it for **Move to**, Edit and Delete.
- Narrow panels and the mobile drawer stack the three columns vertically.
- Project-scoped view: follows the routed session and switches per project. Project ids that OpenCode minted for the same folder are merged.
- **All projects** view that shows every task with its project name.
- Add a task inline, edit it in place, delete it.
- Progress counter (`n of m done`) and a count on each column.
- A **Todo** capsule at the trailing end of the titlebar (always visible, icon plus the project's pending count), plus `mod+shift+t`, `/todo`, and a sidebar entry when the app shows one.
- Works **before a session exists**: with no session open the board docks at the window's right edge; once a session is open it opens as a tab in the right drawer, and the sidebar entry keeps working.
- State persists in a plugin store.

![The board panel](docs/kanban-panel.png)

## Install

Install from the latest GitHub release. The installer picks the Rune folder for your OS and channel
(dev, stable or beta), downloads the release, and replaces the installed copy.

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/BarbarianTarkus/todo-rune/main/install.ps1 | iex
```

**macOS / Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/BarbarianTarkus/todo-rune/main/install.sh | sh
```

Set `RUNE_CHANNEL=stable` (or `beta`) if the installer doesn't pick your build's folder, or
`RUNE_PLUGINS_DIR` to install somewhere else. Re-run the same command to update.

Rune asks you to trust the plugin the first time, and again after every update because trust is per
file hash. Restart Rune, or use Settings › Extensions › Plugins › Reload.

Manual install: copy the folder into `<data>/rune-opencode/plugins/todo-rune` — `%APPDATA%` on
Windows, `~/Library/Application Support/` on macOS, `~/.local/share/` on Linux (add `.stable` or
`.beta` for those builds).

To try a checkout without installing it:

```powershell
opencode-desktop.exe --plugin-dir C:\path\to\todo-rune
```

## Usage

| Action | How |
| --- | --- |
| Open the board | Click **Todo** at the top-right of the titlebar (or the sidebar, when shown), `mod+shift+t`, or `/todo` |
| Add a task | Type a title and an optional description, then press Enter (or **Add**) |
| Move a task | Drag the card to another column, **‹** / **›**, or right-click → **Move to** |
| Edit a task | Pencil button, then Enter to save (or right-click → Edit) |
| Delete a task | Trash button, or right-click → Delete |
| Change project | The dropdown under the input |

## Development

```powershell
node --test model.test.js
opencode-desktop.exe --plugin-dir .
opencode-desktop.exe --plugin-index
```

## Releasing

Tag a version that matches `version` in `plugin.toml` and push it:

```sh
git tag v0.3.0
git push origin v0.3.0
```

The workflow builds `todo-rune.zip` and `todo-rune.tar.gz` and attaches them to the GitHub release;
`install.ps1` and `install.sh` fetch `releases/latest`.

## Files

| File | Purpose |
| --- | --- |
| `plugin.toml` | Plugin manifest: id, contract, entry, store |
| `init.js` | Capsule, dock/panel board, launcher row, command and card rendering |
| `model.js` | Pure task/project model: add, move, update, remove, filters |
| `model.test.js` | Tests for the model |
| `locales/en.json`, `locales/es.json` | UI strings |
| `install.ps1`, `install.sh` | One-command installers for Windows and macOS/Linux |
| `.github/workflows/release.yml` | Packages `todo-rune.zip` / `.tar.gz` for a tag |

## License

MIT
