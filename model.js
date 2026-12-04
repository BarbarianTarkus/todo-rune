"use strict";

const STATUSES = ["todo", "doing", "done"];
const ALL = "*";

function emptyBoard() {
    return { tasks: [] };
}

function readBoard(board) {
    return board && Array.isArray(board.tasks) ? board.tasks : [];
}

function projectKey(session) {
    if (!session) return null;
    const scope = session.projectId != null ? session.projectId : session.directory;
    if (!scope) return null;
    return `${session.serverId || "local"}:${scope}`;
}

function projectName(directory) {
    const parts = String(directory || "").split(/[\\/]+/).filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : "";
}

function tasks(board, keys) {
    const list = readBoard(board);
    if (keys === ALL) return list;
    const wanted = Array.isArray(keys) ? keys : [keys];
    return list.filter((task) => wanted.includes(task.project));
}

function addTask(board, task) {
    return { tasks: [...readBoard(board), task] };
}

function updateTask(board, id, patch) {
    return {
        tasks: readBoard(board).map((task) => (task.id === id ? { ...task, ...patch } : task)),
    };
}

function removeTask(board, id) {
    return { tasks: readBoard(board).filter((task) => task.id !== id) };
}

function moveTask(board, id, delta) {
    return {
        tasks: readBoard(board).map((task) => {
            if (task.id !== id) return task;
            const index = STATUSES.indexOf(task.status);
            const next = Math.min(STATUSES.length - 1, Math.max(0, (index < 0 ? 0 : index) + delta));
            return { ...task, status: STATUSES[next] };
        }),
    };
}

function counts(list) {
    const out = { todo: 0, doing: 0, done: 0 };
    for (const task of list) {
        if (out[task.status] !== undefined) out[task.status] += 1;
    }
    return out;
}

// OpenCode mints a new project id when the folder's VCS identity changes, so
// one directory can hold several ids. They are shown (and share tasks) as one.
function projects(board, sessions, currentKey) {
    const map = new Map();
    for (const session of sessions || []) {
        const key = projectKey(session);
        if (!key) continue;
        const directory = session.directory || "";
        const id = `${session.serverId || "local"}|${directory.toLowerCase()}`;
        let group = map.get(id);
        if (!group) {
            group = {
                key,
                name: projectName(directory) || session.title || key,
                directory,
                keys: [],
            };
            map.set(id, group);
        }
        if (!group.keys.includes(key)) group.keys.push(key);
        if (key === currentKey) group.key = key;
    }
    // Projects whose session is gone still keep their tasks reachable.
    const known = [...map.values()].flatMap((group) => group.keys);
    for (const task of readBoard(board)) {
        if (!task.project || known.includes(task.project)) continue;
        map.set(`task|${task.project}`, {
            key: task.project,
            name: task.projectName || task.project,
            directory: "",
            keys: [task.project],
        });
        known.push(task.project);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function pending(list) {
    return list.filter((task) => task.status !== "done").length;
}

module.exports = {
    STATUSES,
    ALL,
    emptyBoard,
    projectKey,
    projectName,
    tasks,
    addTask,
    updateTask,
    removeTask,
    moveTask,
    counts,
    projects,
    pending,
};
