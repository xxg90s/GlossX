// tests/batch-import.test.js
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const storageData = { vocabItems: {}, snippetItems: {} };
const sandbox = {
    console,
    browser: {
        storage: {
            local: {
                async get(key) {
                    if (typeof key === "string") return { [key]: storageData[key] };
                    return { ...storageData };
                },
                async set(obj) {
                    Object.assign(storageData, obj);
                }
            }
        }
    }
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);

for (const file of [
    "snippet-utils.js",
    "snippet-storage.js",
    "vocab-storage.js",
    "batch-import.js"
]) {
    vm.runInContext(
        fs.readFileSync(
            path.resolve(__dirname, `../Shared (Extension)/Resources/lib/${file}`),
            "utf8"
        ),
        sandbox,
        { filename: file }
    );
}

const B = sandbox.GlossX.BatchImport;

const sample = `
- 今晚有聚餐：I've got a family dinner tonight.
- 今晚得去聚餐：I've got to go to a family dinner tonight.（got to 后面要加动词）

**umbrella**（伞）
sky（天空）（常和 cloud 一起记）
not a valid line
`.trim();

const parsed = B.parse(sample);
assert.equal(parsed.entries.length, 4);
assert.equal(parsed.unrecognized.length, 1);
assert.match(parsed.unrecognized[0], /not a valid line/);

const phrase1 = parsed.entries.find((e) => e.kind === "snippet" && e.text.includes("family dinner tonight") && !e.text.includes("got to"));
assert.ok(phrase1);
assert.equal(phrase1.translation, "今晚有聚餐");
assert.equal(phrase1.note || "", "");

const phrase2 = parsed.entries.find((e) => e.kind === "snippet" && e.text.includes("got to go"));
assert.ok(phrase2);
assert.equal(phrase2.translation, "今晚得去聚餐");
assert.equal(phrase2.note, "got to 后面要加动词");

const umbrella = parsed.entries.find((e) => e.kind === "vocab" && e.word === "umbrella");
assert.ok(umbrella);
assert.equal(umbrella.definitions.join("|"), "伞");
assert.equal(umbrella.note || "", "");

const skyNote = parsed.entries.find((e) => e.kind === "vocab" && e.word === "sky");
assert.ok(skyNote);
assert.equal(skyNote.definitions.join("|"), "天空");
assert.equal(skyNote.note, "常和 cloud 一起记");

assert.equal(
    B.parse("**sky**（天空）").entries[0].word,
    "sky"
);

(async () => {
    const first = await B.importEntries(parsed.entries);
    assert.equal(first.added, 4);
    assert.equal(first.skipped, 0);
    assert.equal(first.failed, 0);

    const vocab = storageData.vocabItems;
    assert.ok(vocab.umbrella);
    assert.equal(vocab.umbrella.definitions[0], "伞");
    assert.ok(vocab.sky);
    assert.equal(vocab.sky.note, "常和 cloud 一起记");

    const snippets = Object.values(storageData.snippetItems);
    assert.equal(snippets.length, 2);
    const withNote = snippets.find((s) => s.note);
    assert.ok(withNote);
    assert.equal(withNote.note, "got to 后面要加动词");
    assert.equal(withNote.type, "phrase");
    assert.equal(withNote.translation, "今晚得去聚餐");
    assert.equal(withNote.context.hostname, "manual");

    const second = await B.importEntries(parsed.entries);
    assert.equal(second.added, 0);
    assert.equal(second.skipped, 4);

    console.log("batch-import tests passed");
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
