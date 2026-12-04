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

function tasks(board, key) {
    const list = readBoard(board);
    return key === ALL ? list : list.filter((task) => task.project === key);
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

function projects(board, sessions) {
    const map = new Map();
    for (const session of sessions || []) {
        const key = projectKey(session);
        if (!key || map.has(key)) continue;
        map.set(key, {
            key,
            name: projectName(session.directory) || session.title || key,
            directory: session.directory || "",
        });
    }
    // Projects whose session is gone still keep their tasks reachable.
    for (const task of readBoard(board)) {
        if (!task.project || map.has(task.project)) continue;
        map.set(task.project, {
            key: task.project,
            name: task.projectName || task.project,
            directory: "",
        });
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
