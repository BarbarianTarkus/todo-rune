"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("./model");

const SESSIONS = [
    { serverId: "local", projectId: "p1", directory: "C:\\work\\alpha" },
    { serverId: "local", projectId: "p2", directory: "C:\\work\\beta\\gamma" },
    { serverId: "remote", projectId: "p1", directory: "/srv/alpha" },
    { serverId: "local", projectId: null, directory: "D:\\scratch" },
];

test("projectKey uses the project, or the directory outside a project", () => {
    assert.equal(model.projectKey(SESSIONS[0]), "local:p1");
    assert.equal(model.projectKey(SESSIONS[2]), "remote:p1");
    assert.equal(model.projectKey(SESSIONS[3]), "local:D:\\scratch");
    assert.equal(model.projectKey(null), null);
});

test("projectName is the last folder segment", () => {
    assert.equal(model.projectName("C:\\work\\beta\\gamma"), "gamma");
    assert.equal(model.projectName("/srv/alpha"), "alpha");
    assert.equal(model.projectName(""), "");
});

test("projects deduplicates by key and falls back to stored names", () => {
    const board = model.addTask(model.emptyBoard(), {
        id: "1",
        project: "local:gone",
        projectName: "gone",
        text: "kept",
        status: "todo",
    });
    const list = model.projects(board, SESSIONS);
    assert.deepEqual(
        list.map((project) => project.name),
        ["alpha", "alpha", "gamma", "gone", "scratch"]
    );
    assert.equal(list.find((project) => project.key === "local:gone").name, "gone");
});

test("one directory groups the project ids OpenCode minted over time", () => {
    const sessions = [
        { serverId: "local", projectId: "old", directory: "C:\\work\\alpha" },
        { serverId: "local", projectId: "new", directory: "C:\\work\\alpha" },
        { serverId: "remote", projectId: "old", directory: "C:\\work\\alpha" },
    ];
    let board = model.emptyBoard();
    board = model.addTask(board, { id: "a", project: "local:old", text: "before", status: "todo" });
    board = model.addTask(board, { id: "b", project: "local:new", text: "after", status: "todo" });
    const list = model.projects(board, sessions, "local:new");
    assert.deepEqual(
        list.map((group) => [group.name, group.key, group.keys]),
        [
            ["alpha", "local:new", ["local:old", "local:new"]],
            ["alpha", "remote:old", ["remote:old"]],
        ]
    );
    const local = list[0];
    assert.deepEqual(model.tasks(board, local.keys).map((task) => task.id), ["a", "b"]);
});

test("add, update, move and remove keep other tasks untouched", () => {
    let board = model.emptyBoard();
    board = model.addTask(board, { id: "a", project: "k", text: "one", status: "todo" });
    board = model.addTask(board, { id: "b", project: "k", text: "two", status: "todo" });
    board = model.moveTask(board, "a", 1);
    board = model.updateTask(board, "a", { text: "one!" });
    assert.deepEqual(model.tasks(board, "k").map((task) => [task.id, task.text, task.status]), [
        ["a", "one!", "doing"],
        ["b", "two", "todo"],
    ]);
    assert.equal(model.moveTask(board, "a", -5).tasks[0].status, "todo");
    assert.equal(model.moveTask(board, "a", 5).tasks[0].status, "done");
    board = model.removeTask(board, "a");
    assert.equal(model.tasks(board, "k").length, 1);
});

test("a task keeps its description through updates", () => {
    let board = model.addTask(model.emptyBoard(), {
        id: "a",
        project: "k",
        text: "title",
        description: "details",
        status: "todo",
    });
    board = model.updateTask(board, "a", { text: "title!" });
    assert.equal(model.tasks(board, "k")[0].description, "details");
    board = model.updateTask(board, "a", { description: "" });
    assert.equal(model.tasks(board, "k")[0].description, "");
});

test("counts and pending follow the status", () => {
    const list = [
        { id: "a", status: "todo" },
        { id: "b", status: "doing" },
        { id: "c", status: "done" },
        { id: "d", status: "done" },
    ];
    assert.deepEqual(model.counts(list), { todo: 1, doing: 1, done: 2 });
    assert.equal(model.pending(list), 2);
});

test("the all-projects view returns every task", () => {
    const board = { tasks: [{ id: "a", project: "x" }, { id: "b", project: "y" }] };
    assert.equal(model.tasks(board, model.ALL).length, 2);
    assert.equal(model.tasks(board, "x").length, 1);
});
