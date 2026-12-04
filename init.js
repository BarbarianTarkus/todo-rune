const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const model = require("./model");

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
    const I18n = ctx.GetService("I18n");
    const Layout = ctx.GetService("Layout");
    const Sessions = ctx.GetService("Sessions");
    const Store = ctx.GetService("Store");
    const System = ctx.GetService("System");

    const boards = Store.Value("boards", model.emptyBoard());
    const editor = ctx.CreateEditor();
    const editEditor = ctx.CreateEditor();
    const changed = ctx.CreateSignal();

    let editingId = null;
    let picked = null; // null follows the routed session's project

    function board() {
        const value = boards.Get();
        return value && Array.isArray(value.tasks) ? value : model.emptyBoard();
    }

    function projectList() {
        const session = Sessions.Routed() || null;
        const sessions =
            typeof Sessions.List === "function"
                ? Sessions.List({ server: "*" })
                : session
                  ? [session]
                  : [];
        const list = model.projects(board(), sessions);
        const currentKey = model.projectKey(session);
        if (currentKey && !list.some((item) => item.key === currentKey)) {
            list.push({
                key: currentKey,
                name: model.projectName(session.directory) || session.title,
                directory: session.directory || "",
            });
        }
        return { list, currentKey };
    }

    function viewKey(list, currentKey) {
        if (picked === model.ALL) return model.ALL;
        if (picked && list.some((item) => item.key === picked)) return picked;
        return currentKey || model.ALL;
    }

    function addKey(list, currentKey) {
        if (picked && picked !== model.ALL && list.some((item) => item.key === picked)) {
            return picked;
        }
        return currentKey || null;
    }

    function add(list, currentKey) {
        const text = editor.Text().trim();
        const key = addKey(list, currentKey);
        if (text === "" || !key) return;
        const project = list.find((item) => item.key === key);
        boards.Set(
            model.addTask(board(), {
                id: System.RandomId(),
                project: key,
                projectName: project ? project.name : key,
                text,
                status: "todo",
                created: Date.now(),
            })
        );
        editor.SetText("");
        editor.Focus();
    }

    function startEdit(task) {
        editingId = task.id;
        editEditor.SetText(task.text);
        editEditor.Focus();
        changed.Fire();
    }

    function saveEdit() {
        const text = editEditor.Text().trim();
        if (editingId && text !== "") {
            boards.Set(model.updateTask(board(), editingId, { text }));
        }
        editingId = null;
        changed.Fire();
    }

    function cancelEdit() {
        editingId = null;
        changed.Fire();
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
                    ui.row({ gap: 4, justify: "end" }, [
                        ui.iconButton({
                            icon: "close",
                            label: I18n.T("cancel"),
                            size: "small",
                            onPress: cancelEdit,
                        }),
                        ui.iconButton({
                            icon: "check",
                            label: I18n.T("save"),
                            size: "small",
                            onPress: saveEdit,
                        }),
                    ]),
                ]
            );
        }

        const index = model.STATUSES.indexOf(task.status);
        return ui.col({ key: task.id, ...CARD, gap: 4 }, [
            showProject && task.projectName
                ? ui.text(task.projectName, { size: 11, color: "text-weak" })
                : null,
            ui.text(task.text, {
                size: 13,
                color: task.status === "done" ? "text-weak" : undefined,
            }),
            ui.row({ gap: 2, align: "center" }, [
                ui.iconButton({
                    icon: "chevron-left",
                    label: I18n.T("move.back"),
                    size: "small",
                    disabled: index <= 0,
                    onPress: () => boards.Set(model.moveTask(board(), task.id, -1)),
                }),
                ui.iconButton({
                    icon: "chevron-right",
                    label: I18n.T("move.forward"),
                    size: "small",
                    disabled: index >= model.STATUSES.length - 1,
                    onPress: () => boards.Set(model.moveTask(board(), task.id, 1)),
                }),
                ui.box({ grow: 1 }),
                ui.iconButton({
                    icon: "pencil",
                    label: I18n.T("edit"),
                    size: "small",
                    onPress: () => startEdit(task),
                }),
                ui.iconButton({
                    icon: "trash",
                    label: I18n.T("delete"),
                    size: "small",
                    onPress: () => boards.Set(model.removeTask(board(), task.id)),
                }),
            ]),
        ]);
    }

    function column(status, items, showProject) {
        const own = items.filter((item) => item.status === status);
        return ui.col(
            { key: status, grow: 1, gap: 6, pad: 6, radius: 8, fill: "surface-1" },
            [
                ui.row({ gap: 6, align: "center" }, [
                    ui.text(I18n.T(`column.${status}`), { size: 12, color: "text-weak" }),
                    ui.box({ grow: 1 }),
                    ui.text(String(own.length), { size: 12, color: "text-weak" }),
                ]),
                ui.col(
                    { grow: 1, gap: 6, scrollY: true },
                    own.length > 0
                        ? own.map((task) => card(task, showProject))
                        : [ui.text(I18n.T("column.empty"), { size: 12, color: "text-weak" })]
                ),
            ]
        );
    }

    ctx.AddCommand({
        id: "toggle",
        title: I18n.T("command.title"),
        description: I18n.T("command.description"),
        bind: "mod+shift+t",
        slash: { name: "todo" },
        requiresSession: true,
        run: () => {
            Layout.TogglePanel("main");
        },
    });

    ctx.AddSlot({
        id: "sidebar",
        at: "sidebar.section",
        render: (view) => {
            const session = Sessions.Routed();
            if (!session) return null;
            const key = model.projectKey(session);
            const pending = model.pending(model.tasks(board(), key));
            const title = I18n.T("panel.title");

            return view.Memo(
                "sidebar",
                `${key}:${changed.Version()}:${boards.Version()}:${Sessions.Changed.Version()}`,
                () =>
                    ui.col({ w: "full", gap: 2 }, [
                        ui.button({
                            key: "todo-sidebar",
                            w: "full",
                            icon: "circle-check",
                            text: pending > 0 ? `${title} (${pending})` : title,
                            variant: "ghost",
                            onPress: () => Layout.TogglePanel("main"),
                        }),
                    ])
            );
        },
    });

    ctx.AddPanel({
        id: "main",
        title: I18n.T("panel.title"),
        icon: "circle-check",
        width: 520,
        render: (view) => {
            const { list, currentKey } = projectList();
            const key = viewKey(list, currentKey);
            const items = model.tasks(board(), key);
            const counts = model.counts(items);
            const showProject = key === model.ALL;
            const options = [
                { value: model.ALL, label: I18n.T("all") },
                ...list.map((project) => ({ value: project.key, label: project.name })),
            ];
            const canAdd = addKey(list, currentKey) !== null;
            const version = [
                changed.Version(),
                boards.Version(),
                editor.Version(),
                editEditor.Version(),
                Sessions.Changed.Version(),
                key,
                editingId || "",
            ].join(":");

            return view.Memo("panel", version, () =>
                ui.col({ w: "full", h: "full", fill: "bg-base", pad: 12, gap: 8 }, [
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
                    ui.row({ grow: 1, gap: 8, align: "stretch" }, [
                        column("todo", items, showProject),
                        column("doing", items, showProject),
                        column("done", items, showProject),
                    ]),
                ])
            );
        },
    });
});
