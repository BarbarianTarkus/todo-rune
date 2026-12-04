const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

module.exports = plugin.defineWindow((ctx) => {
    const I18n = ctx.GetService("I18n");
    const Layout = ctx.GetService("Layout");
    const Sessions = ctx.GetService("Sessions");
    const Store = ctx.GetService("Store");
    const System = ctx.GetService("System");

    const todos = Store.SessionValue("todos", []);
    const editor = ctx.CreateEditor();
    const changed = ctx.CreateSignal();

    function read(sessionId) {
        const value = todos.Get(sessionId);
        return Array.isArray(value) ? value : [];
    }

    function write(sessionId, list) {
        todos.Set(sessionId, list);
        changed.Fire();
    }

    function add(sessionId) {
        const text = editor.Text().trim();
        if (text === "") return;
        write(sessionId, [...read(sessionId), { id: System.RandomId(), text, done: false }]);
        editor.SetText("");
        editor.Focus();
    }

    function toggle(sessionId, id) {
        write(
            sessionId,
            read(sessionId).map((item) =>
                item.id === id ? { ...item, done: !item.done } : item
            )
        );
    }

    function remove(sessionId, id) {
        write(
            sessionId,
            read(sessionId).filter((item) => item.id !== id)
        );
    }

    function row(sessionId, item) {
        return ui.row({ key: item.id, pad: 8, gap: 8, align: "center" }, [
            ui.checkbox({
                text: item.text,
                checked: item.done,
                grow: 1,
                onChange: () => toggle(sessionId, item.id),
            }),
            ui.iconButton({
                icon: "trash",
                label: I18n.T("delete"),
                size: "small",
                onPress: () => remove(sessionId, item.id),
            }),
        ]);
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
            const pending = read(session.id).filter((item) => !item.done).length;
            const title = I18n.T("panel.title");

            return view.Memo(
                "sidebar",
                `${session.id}:${changed.Version()}:${todos.Version()}`,
                () =>
                    ui.col({ w: "full", gap: 2 }, [
                        ui.button({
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
        render: (view, props) => {
            const sessionId = props.sessionId;
            const items = read(sessionId);
            const done = items.filter((item) => item.done).length;

            return view.Memo("panel", `${sessionId}:${changed.Version()}:${todos.Version()}`, () =>
                ui.col({ w: "full", h: "full", fill: "bg-base" }, [
                    ui.col({ pad: 12, gap: 8 }, [
                        ui.row({ gap: 8, align: "center" }, [
                            ui.field({
                                editor,
                                placeholder: I18n.T("input.placeholder"),
                                grow: 1,
                                onSubmit: () => add(sessionId),
                            }),
                            ui.button({
                                text: I18n.T("add"),
                                onPress: () => add(sessionId),
                            }),
                        ]),
                        items.length > 0
                            ? ui.text(I18n.T("progress", { done, total: items.length }), {
                                  size: 12,
                                  color: "text-weak",
                              })
                            : null,
                    ]),
                    items.length === 0
                        ? ui.col({ grow: 1, center: true }, [
                              ui.text(I18n.T("empty"), { color: "text-weak" }),
                          ])
                        : ui.virtualList({
                              count: items.length,
                              estimatedRowHeight: 36,
                              version: `${sessionId}:${todos.Version()}`,
                              rowKey: (index) => items[index].id,
                              grow: 1,
                              renderRow: (index) => row(sessionId, items[index]),
                          }),
                ])
            );
        },
    });
});
