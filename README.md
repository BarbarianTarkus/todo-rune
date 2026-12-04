# todo-rune

A kanban TODO board for [OpenCode (Rune)](https://github.com/anomalyco/opencode-rune), as a Psychoscript plugin.

Tasks are classified by OpenCode project: the board follows the project of the session you are routed to, and you can switch to any other project, or to **All projects**, from the dropdown.

![The Todo board open in the side panel](docs/kanban.png)

## Features

- Kanban with three columns: **To do**, **Doing** and **Done**.
- One card per task, with **‹** and **›** to move it through the columns.
- Project-scoped view: follows the routed session and switches per project.
- **All projects** view that shows every task with its project name.
- Add a task inline, edit it in place, delete it.
- Progress counter (`n of m done`) and a count on each column.
- Sidebar entry with the project's pending count, plus `mod+shift+t` and `/todo`.
- State persists in a plugin store.

![The board panel](docs/kanban-panel.png)

## Install

The plugin is a folder with `plugin.toml`, `init.js`, `model.js` and `locales/`.
Copy it into the Rune plugins directory:

```powershell
Copy-Item -Recurse . "$env:APPDATA\rune-opencode\plugins\todo-rune"
```

Rune asks you to trust the plugin again after an update (trust is per file hash).

To try a checkout without installing it:

```powershell
opencode-desktop.exe --plugin-dir C:\path\to\todo-rune
```

## Usage

| Action | How |
| --- | --- |
| Open the board | Click **Todo** in the sidebar, `mod+shift+t`, or `/todo` |
| Add a task | Type in **Add a task** and press Enter (or **Add**) |
| Move a task | **‹** moves back, **›** moves forward |
| Edit a task | Pencil button, then Enter to save |
| Delete a task | Trash button |
| Change project | The dropdown under the input |

## Development

```powershell
node --test model.test.js
opencode-desktop.exe --plugin-dir .
opencode-desktop.exe --plugin-index
```

## Files

| File | Purpose |
| --- | --- |
| `plugin.toml` | Plugin manifest: id, contract, entry, store |
| `init.js` | Panel, sidebar slot, command and card rendering |
| `model.js` | Pure task/project model: add, move, update, remove, filters |
| `model.test.js` | Tests for the model |
| `locales/en.json`, `locales/es.json` | UI strings |

## License

MIT
