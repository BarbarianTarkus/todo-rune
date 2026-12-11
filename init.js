const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const model = require("./model");

const TASK_GROUP = "todo-task";

const CARD = {
    w: "full",
    pad: 8,
    gap: 6,
    radius: 8,
    border: "border-base",
    borderWidth: 0.5,
    fill: "bg-base",
};

module.exports = plugin.defineWindow((ctx) => {
    const App = ctx.GetService("App");
    const I18n = ctx.GetService("I18n");
    const Layout = ctx.GetService("Layout");
    const Menu = ctx.GetService("Menu");
    const Sessions = ctx.GetService("Sessions");
    const Store = ctx.GetService("Store");
    const System = ctx.GetService("System");

    const boards = Store.Value("boards", model.emptyBoard());
    const editor = ctx.CreateEditor();
    const descEditor = ctx.CreateEditor();
    const editEditor = ctx.CreateEditor();
    const editDescEditor = ctx.CreateEditor();
    const changed = ctx.CreateSignal();
    // Drag feedback: `dragging` cools down the whole board, `dragOver` marks the
    // destination column. Reset through endDrag so a cancelled drag clears both.
    let dragging = false;
    let dragOver = null;
    const beginDrag = () => {
        if (dragging) return;
        dragging = true;
        dragOver = null;
        changed.Fire();
    };
    const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        dragOver = null;
        changed.Fire();
    };

    let editingId = null;
    let picked = null; // null follows the routed session's project
    let dockOpen = false; // the board docked at the window edge while no session is open

    function save(next) {
        boards.Set(next);
        changed.Fire();
    }

    function board() {
        const value = boards.Get();
        return value && Array.isArray(value.tasks) ? value : model.emptyBoard();
    }

    // The project a surface follows: the routed session, or before one exists the folder
    // the window shows (Home's selected project, or a draft's folder).
    function currentOf(props) {
        const routed = Sessions.Routed();
        if (routed) return routed;
        if (!props || !props.directory) return null;
        return { serverId: props.server || "local", directory: props.directory };
    }

    function projectList(current) {
        const sessions = typeof Sessions.List === "function" ? Sessions.List({ server: "*" }) : [];
        const currentKey = model.projectKey(current);
        if (current && !sessions.some((item) => model.projectKey(item) === currentKey)) {
            sessions.push(current);
        }
        const list = model.projects(board(), sessions, currentKey);
        if (currentKey && !list.some((item) => item.keys.includes(currentKey))) {
            list.push({
                key: currentKey,
                name: model.projectName(current.directory) || current.title || currentKey,
                directory: current.directory || "",
                keys: [currentKey],
            });
        }
        return { list, currentKey };
    }

    function toggle() {
        const session = Sessions.Routed();
        if (session) {
            Layout.TogglePanel("main", { sessionId: session.id });
            return;
        }
        dockOpen = !dockOpen;
        changed.Fire();
    }

    // The board follows into the session: the dock has no session host, so once one is
    // routed the right drawer takes over.
    Sessions.RoutedChanged.Connect((session) => {
        if (!dockOpen || !session) return;
        dockOpen = false;
        Layout.OpenPanel("main", { sessionId: session.id });
        changed.Fire();
    });

    // Room for the window's caption buttons at the trailing end of the titlebar.
    function captionInset() {
        return App.Platform === "windows" ? 146 : 8;
    }

    function scope(list, currentKey) {
        const group = list.find((item) => item.keys.includes(currentKey));
        return group ? group.keys : currentKey ? [currentKey] : [];
    }

    function viewKey(list, currentKey) {
        if (picked === model.ALL) return model.ALL;
        const chosen = list.find((item) => item.keys.includes(picked));
        if (chosen) return chosen.key;
        const current = list.find((item) => item.keys.includes(currentKey));
        return current ? current.key : model.ALL;
    }

    function addKey(list, currentKey) {
        if (picked && picked !== model.ALL) {
            const chosen = list.find((item) => item.keys.includes(picked));
            if (chosen) return chosen.key;
        }
        const current = list.find((item) => item.keys.includes(currentKey));
        return current ? current.key : null;
    }

    function add(list, currentKey) {
        const text = editor.Text().trim();
        const description = descEditor.Text().trim();
        const key = addKey(list, currentKey);
        if (text === "" || !key) return;
        const project = list.find((item) => item.key === key);
        save(
            model.addTask(board(), {
                id: System.RandomId(),
                project: key,
                projectName: project ? project.name : key,
                text,
                description,
                status: "todo",
                created: Date.now(),
            })
        );
        editor.SetText("");
        descEditor.SetText("");
        editor.Focus();
    }

    function startEdit(task) {
        editingId = task.id;
        editEditor.SetText(task.text);
        editDescEditor.SetText(task.description || "");
        editEditor.Focus();
        changed.Fire();
    }

    function saveEdit() {
        const text = editEditor.Text().trim();
        const description = editDescEditor.Text().trim();
        if (editingId && text !== "") {
            save(model.updateTask(board(), editingId, { text, description }));
        }
        editingId = null;
        changed.Fire();
    }

    function cancelEdit() {
        editingId = null;
        changed.Fire();
    }

    async function taskMenu(task, event) {
        const picked = await Menu.OpenAsync({
            x: event.x,
            y: event.y,
            items: [
                { kind: "group", title: I18n.T("menu.move") },
                ...model.STATUSES.map((status) => ({
                    id: `move:${status}`,
                    title: I18n.T(`column.${status}`),
                    enabled: task.status !== status,
                })),
                { kind: "separator" },
                { id: "edit", title: I18n.T("edit"), icon: "pencil-line" },
                { id: "delete", title: I18n.T("delete"), icon: "trash", danger: true },
            ],
        });
        if (!picked) return;
        if (picked.startsWith("move:")) {
            save(model.updateTask(board(), task.id, { status: picked.slice(5) }));
        } else if (picked === "edit") {
            startEdit(task);
        } else if (picked === "delete") {
            save(model.removeTask(board(), task.id));
        }
    }

    function card(task, showProject) {
        if (editingId === task.id) {
            return ui.col(
                { key: `edit:${task.id}`, ...CARD },
                [
                    ui.field({
                        key: `field:${task.id}`,
                        editor: editEditor,
                        grow: 1,
                        onSubmit: saveEdit,
                    }),
                    ui.field({
                        key: `desc:${task.id}`,
                        editor: editDescEditor,
                        placeholder: I18n.T("input.description"),
                        grow: 1,
                        onSubmit: saveEdit,
                    }),
                    ui.row({ gap: 4, justify: "end" }, [
                        ui.iconButton({
                            icon: "close",
                            label: I18n.T("cancel"),
                            help: I18n.T("cancel"),
                            size: "small",
                            onPress: cancelEdit,
                        }),
                        ui.iconButton({
                            icon: "check",
                            label: I18n.T("save"),
                            help: I18n.T("save"),
                            size: "small",
                            onPress: saveEdit,
                        }),
                    ]),
                ]
            );
        }

        const index = model.STATUSES.indexOf(task.status);
        return ui.dragItem(
            {
                key: task.id,
                group: TASK_GROUP,
                data: task.id,
                label: task.text,
                cursor: "grab",
                onDragStart: beginDrag,
                onDragEnd: endDrag,
            },
            [
                ui.frame(
                    {
                        direction: "col",
                        ...CARD,
                        gap: 4,
                        minW: 0,
                        shrink: true,
                        onContextMenu: (event) => taskMenu(task, event),
                    },
                    [
                        showProject && task.projectName
                            ? ui.text(task.projectName, { size: 11, color: "text-weak" })
                            : null,
                        ui.text(task.text, {
                            size: 13,
                            color: task.status === "done" ? "text-weak" : undefined,
                        }),
                        task.description
                            ? ui.text(task.description, { size: 12, color: "text-weak" })
                            : null,
                        ui.row({ gap: 2, align: "center" }, [
                            ui.icon("handle", {
                                size: 12,
                                color: "text-weak",
                                help: I18n.T("help.drag"),
                            }),
                            ui.iconButton({
                                icon: "chevron-left",
                                label: I18n.T("move.back"),
                                help: I18n.T("move.back"),
                                size: "small",
                                disabled: index <= 0,
                                onPress: () => save(model.moveTask(board(), task.id, -1)),
                            }),
                            ui.iconButton({
                                icon: "chevron-right",
                                label: I18n.T("move.forward"),
                                help: I18n.T("move.forward"),
                                size: "small",
                                disabled: index >= model.STATUSES.length - 1,
                                onPress: () => save(model.moveTask(board(), task.id, 1)),
                            }),
                            ui.box({ grow: 1 }),
                            ui.iconButton({
                                icon: "pencil-line",
                                label: I18n.T("edit"),
                                help: I18n.T("edit"),
                                size: "small",
                                onPress: () => startEdit(task),
                            }),
                            ui.iconButton({
                                icon: "trash",
                                label: I18n.T("delete"),
                                help: I18n.T("delete"),
                                size: "small",
                                onPress: () => save(model.removeTask(board(), task.id)),
                            }),
                        ]),
                    ]
                ),
            ]
        );
    }

    function column(status, items, showProject, stacked) {
        const own = items.filter((item) => item.status === status);
        const onDrop = (event) =>
            save(model.updateTask(board(), event.data, { status }));
        const over = dragging && dragOver === status;
        const box = {
            key: status,
            gap: 6,
            pad: 6,
            radius: 8,
            minW: 0,
            fill: over ? "accent-subtle" : "surface-1",
            outline: over ? "accent" : dragging ? "border-strong" : undefined,
            outlineWidth: over ? 2 : 1,
            scale: over ? 1.02 : 1,
            bounce: true,
        };
        const zone = {
            group: TASK_GROUP,
            onDragOver: () => {
                if (dragOver === status) return;
                dragging = true;
                dragOver = status;
                changed.Fire();
            },
            onDrop: (event) => {
                endDrag();
                onDrop(event);
            },
        };
        return ui.col(stacked ? { ...box, clip: false } : { ...box, grow: 1 }, [
                ui.row({ gap: 6, align: "center" }, [
                    ui.text(I18n.T(`column.${status}`), { size: 12, color: "text-weak" }),
                    ui.box({ grow: 1 }),
                    ui.text(String(own.length), { size: 12, color: "text-weak" }),
                ]),
                ui.dropZone(
                    stacked
                        ? { ...zone, gap: 6, minH: 60, minW: 0 }
                        : { ...zone, gap: 6, grow: 1, minW: 0, scrollY: true },
                    own.length > 0
                        ? own.map((task) => card(task, showProject))
                        : [ui.text(I18n.T("column.empty"), { size: 12, color: "text-weak" })]
                ),
            ]
        );
    }

    function boardBody(width, current, mobile) {
        const { list, currentKey } = projectList(current);
        const key = viewKey(list, currentKey);
        const group = list.find((item) => item.key === key);
        const items =
            key === model.ALL
                ? model.tasks(board(), model.ALL)
                : model.tasks(board(), group ? group.keys : []);
        const counts = model.counts(items);
        const showProject = key === model.ALL;
        const options = [
            { value: model.ALL, label: I18n.T("all") },
            ...list.map((project) => ({ value: project.key, label: project.name })),
        ];
        const canAdd = addKey(list, currentKey) !== null;
        const stacked = width < 560 || mobile;
        // No view.Memo here: the host registers drop zones per surface render, so
        // memoizing the board body silently kills drag and drop.
        return ui.col({ w: "full", h: "full", fill: "bg-base", pad: 12, gap: 8 }, [
            ui.col({ gap: 6 }, [
                ui.row({ gap: 8, align: "center" }, [
                    ui.field({
                        key: "todo-add",
                        editor,
                        placeholder: I18n.T("input.placeholder"),
                        grow: 1,
                        onSubmit: () => add(list, currentKey),
                    }),
                    ui.button({
                        text: I18n.T("add"),
                        disabled: !canAdd,
                        onPress: () => add(list, currentKey),
                    }),
                ]),
                ui.field({
                    key: "todo-add-desc",
                    editor: descEditor,
                    placeholder: I18n.T("input.description"),
                    grow: 1,
                    onSubmit: () => add(list, currentKey),
                }),
            ]),
            ui.row({ gap: 8, align: "center" }, [
                ui.select({
                    key: "project",
                    value: key,
                    grow: 1,
                    options,
                    onChange: (event) => {
                        picked = event.value;
                        editingId = null;
                        changed.Fire();
                    },
                }),
                ui.text(
                    I18n.T("progress", { done: counts.done, total: items.length }),
                    { size: 12, color: "text-weak" }
                ),
            ]),
            stacked
                ? ui.col({ grow: 1, gap: 8, scrollY: true }, [
                      column("todo", items, showProject, true),
                      column("doing", items, showProject, true),
                      column("done", items, showProject, true),
                  ])
                : ui.row({ grow: 1, gap: 8, align: "stretch", cols: 3 }, [
                      column("todo", items, showProject, false),
                      column("doing", items, showProject, false),
                      column("done", items, showProject, false),
                  ]),
        ]);
    }

    ctx.AddCommand({
        id: "toggle",
        title: I18n.T("command.title"),
        description: I18n.T("command.description"),
        bind: "mod+shift+t",
        slash: { name: "todo" },
        run: toggle,
    });

    // The launcher row: a session.panel item so it can show the pending count (dynamic
    // detail) and the command's shortcut, as the native panels do.
    ctx.AddMenuItem({
        menu: "session.panel",
        id: "main",
        title: I18n.T("panel.title"),
        icon: "circle-check",
        keybind: "todo-rune.toggle",
        detail: (sessionId) => {
            const session = Sessions.Get(sessionId) || Sessions.Routed();
            const { list, currentKey } = projectList(session);
            const pending = model.pending(model.tasks(board(), scope(list, currentKey)));
            return I18n.T("launcher.detail", { count: pending });
        },
        opened: (sessionId) => Layout.PanelState("main", sessionId) !== "closed",
        run: (sessionId) => {
            Layout.OpenPanel("main", sessionId ? { sessionId } : undefined);
        },
    });

    // The trailing-end capsule, drawn in the window overlay because Rune has no plugin
    // slot in the titlebar's own row. Empty parts of the overlay pass clicks through.
    ctx.AddSlot({
        id: "capsule",
        at: "window.overlay",
        render: (view, props) => {
            if (Layout.Narrow()) return null;
            const current = currentOf(props);
            const { list, currentKey } = projectList(current);
            const keys = currentKey ? scope(list, currentKey) : model.ALL;
            const pending = model.pending(model.tasks(board(), keys));
            const title = I18n.T("panel.title");

            return view.Memo(
                "capsule",
                `${pending}:${changed.Version()}:${boards.Version()}:${Sessions.Changed.Version()}:${Sessions.RoutedChanged.Version()}:${Layout.Narrow()}`,
                () =>
                    ui.row(
                        { w: "full", h: 34, justify: "end", align: "center", pt: 10, pr: captionInset() },
                        [
                            ui.row(
                                {
                                    key: "todo-capsule",
                                    h: 24,
                                    gap: 6,
                                    pl: 6,
                                    pr: 8,
                                    radius: 12,
                                    align: "center",
                                    fill: "surface-1",
                                    border: "border-base",
                                    borderWidth: 0.5,
                                    hover: "surface-hover",
                                    role: "button",
                                    label: title,
                                    help: I18n.T("command.description"),
                                    onPress: toggle,
                                },
                                [
                                    ui.icon("circle-check", { size: 14, color: "icon-weak" }),
                                    ui.text(title, { size: 11, color: "text-base" }),
                                    pending > 0
                                        ? ui.box(
                                              {
                                                  key: "count",
                                                  h: 14,
                                                  minW: 14,
                                                  px: 4,
                                                  radius: 7,
                                                  align: "center",
                                                  justify: "center",
                                                  fill: "surface-2",
                                              },
                                              [ui.text(String(pending), { size: 9, color: "text-weak" })]
                                          )
                                        : null,
                                ]
                            ),
                        ]
                    )
            );
        },
    });

    // Before a session exists there is no side panel to host the board, so it docks at
    // the window's trailing edge. A session hands it to the panel (see RoutedChanged).
    ctx.AddSlot({
        id: "dock",
        at: "window.right",
        render: (view, props) => {
            if (!dockOpen || Sessions.Routed() || Layout.Narrow()) return null;
            const width = 520;
            return ui.frame(
                {
                    key: "todo-dock",
                    direction: "col",
                    w: width,
                    h: "full",
                    fill: "bg-base",
                    border: "border-base",
                    borderSides: [0, 0, 0, 0.5],
                },
                [boardBody(width, currentOf(props), false)]
            );
        },
    });

    ctx.AddSlot({
        id: "sidebar",
        at: "sidebar.section",
        render: (view, props) => {
            const current = currentOf(props);
            const { list, currentKey } = projectList(current);
            const keys = currentKey ? scope(list, currentKey) : model.ALL;
            const pending = model.pending(model.tasks(board(), keys));
            const title = I18n.T("panel.title");

            return view.Memo(
                "sidebar",
                `${keys.join(",")}:${changed.Version()}:${boards.Version()}:${Sessions.Changed.Version()}:${Sessions.RoutedChanged.Version()}`,
                () =>
                    ui.col({ w: "full", gap: 2 }, [
                        ui.button({
                            key: "todo-sidebar",
                            w: "full",
                            icon: "circle-check",
                            text: pending > 0 ? `${title} (${pending})` : title,
                            variant: "ghost",
                            help: I18n.T("command.description"),
                            keybind: "todo-rune.toggle",
                            onPress: toggle,
                        }),
                    ])
            );
        },
    });

    ctx.AddPanel({
        id: "main",
        title: I18n.T("panel.title"),
        icon: "circle-check",
        launcher: false,
        width: 520,
        mobile: { title: I18n.T("panel.title"), order: 50, kind: "drawer" },
        render: (view, props) =>
            boardBody(props.width, Sessions.Routed(), props.placement === "mobile"),
    });
});
