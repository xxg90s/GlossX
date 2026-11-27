// Shared (Extension)/Resources/lib/batch-import.js
(function (global) {
    const MANUAL_HOST = "manual";
    const LIST_PREFIX = /^(?:[-*•]|\d+[.)])\s+/;

    function normalizeLine(raw) {
        return String(raw || "")
            .replace(/^\uFEFF/, "")
            .replace(LIST_PREFIX, "")
            .trim();
    }

    function stripMarkdownWord(value) {
        const text = String(value || "").trim();
        const bold = text.match(/^\*\*(.+)\*\*$/);
        return bold ? bold[1].trim() : text;
    }

    function hasCjk(value) {
        return /[\u4e00-\u9fff]/.test(String(value || ""));
    }

    function splitTrailingNote(text) {
        const source = String(text || "").trim();
        const match = source.match(/^(.*?)[（(]([^（）()]*)[）)]\s*$/);
        if (!match) return { body: source, note: "" };
        const note = match[2].trim();
        if (!note || !hasCjk(note)) {
            return { body: source, note: "" };
        }
        return { body: match[1].trim(), note };
    }

    function parseSnippetLine(line) {
        const colonMatch = line.match(/^(.+?)[：:](.+)$/);
        if (!colonMatch) return null;
        const left = colonMatch[1].trim();
        const rightRaw = colonMatch[2].trim();
        if (!left || !rightRaw) return null;
        if (!hasCjk(left)) return null;
        if (!/[A-Za-z]/.test(rightRaw)) return null;

        const { body: english, note } = splitTrailingNote(rightRaw);
        if (!english || !/[A-Za-z]/.test(english)) return null;

        return {
            kind: "snippet",
            text: english,
            translation: left,
            note: note || undefined
        };
    }

    function parseVocabLine(line) {
        const match = line.match(
            /^(.+?)\s*[（(]([^（）()]*)[）)]\s*(?:[（(]([^（）()]*)[）)])?\s*$/
        );
        if (!match) return null;

        const word = stripMarkdownWord(match[1]);
        const definition = String(match[2] || "").trim();
        const note = String(match[3] || "").trim();
        if (!word || !definition) return null;
        if (!/^[A-Za-z][A-Za-z\-']*(?:\s+[A-Za-z][A-Za-z\-']*){0,4}$/.test(word)) {
            return null;
        }
        if (!hasCjk(definition)) return null;

        return {
            kind: "vocab",
            word,
            definitions: [definition],
            note: note || undefined
        };
    }

    function parseLine(raw) {
        const line = normalizeLine(raw);
        if (!line) return { empty: true };
        const snippet = parseSnippetLine(line);
        if (snippet) return { entry: snippet };
        const vocab = parseVocabLine(line);
        if (vocab) return { entry: vocab };
        return { unrecognized: line };
    }

    function parse(text) {
        const entries = [];
        const unrecognized = [];
        String(text || "").split(/\r?\n/).forEach((raw) => {
            const result = parseLine(raw);
            if (result.empty) return;
            if (result.entry) {
                entries.push(result.entry);
                return;
            }
            if (result.unrecognized) unrecognized.push(result.unrecognized);
        });
        return { entries, unrecognized };
    }

    async function importVocabEntry(entry) {
        const storage = global.GlossX?.VocabStorage;
        if (!storage?.saveItem || !storage.getVocabItems) {
            return { status: "failed", error: "生词存储不可用" };
        }
        const id = String(entry.word || "").toLowerCase();
        const items = await storage.getVocabItems();
        if (items[id]) return { status: "skipped" };

        const result = await storage.saveItem({
            id,
            word: entry.word,
            definitions: entry.definitions || [],
            note: entry.note || "",
            skipLookup: true
        });
        if (!result?.ok) return { status: "failed", error: result?.error || "保存失败" };
        if (!result.isNew) return { status: "skipped" };
        return { status: "added", item: result.item };
    }

    async function importSnippetEntry(entry) {
        const storage = global.GlossX?.SnippetStorage;
        if (!storage?.saveItem || !storage.getItems) {
            return { status: "failed", error: "句库存储不可用" };
        }
        const utils = global.GlossX?.SnippetUtils;
        const text = utils?.normalizeText
            ? utils.normalizeText(entry.text)
            : String(entry.text || "").trim();
        const id = utils?.buildSnippetId
            ? utils.buildSnippetId(text, MANUAL_HOST)
            : "";
        const items = await storage.getItems();
        if (id && items[id]) return { status: "skipped" };

        const translation = String(entry.translation || "").trim();
        const result = await storage.saveItem({
            text,
            translation,
            note: entry.note || "",
            type: "phrase",
            skipLookup: true,
            context: {
                fullEnglish: text,
                fullChinese: translation,
                pageUrl: "",
                pageTitle: "手动新增",
                hostname: MANUAL_HOST
            }
        });
        if (!result?.ok) return { status: "failed", error: result?.error || "保存失败" };
        if (!result.isNew) return { status: "skipped" };
        return { status: "added", item: result.item };
    }

    async function importEntries(entries) {
        const summary = { added: 0, skipped: 0, failed: 0, errors: [] };
        for (const entry of entries || []) {
            let result;
            if (entry?.kind === "vocab") {
                result = await importVocabEntry(entry);
            } else if (entry?.kind === "snippet") {
                result = await importSnippetEntry(entry);
            } else {
                result = { status: "failed", error: "未知类型" };
            }
            if (result.status === "added") summary.added += 1;
            else if (result.status === "skipped") summary.skipped += 1;
            else {
                summary.failed += 1;
                if (result.error) summary.errors.push(result.error);
            }
        }
        return summary;
    }

    global.GlossX = global.GlossX || {};
    global.GlossX.BatchImport = {
        parse,
        parseLine,
        importEntries,
        MANUAL_HOST
    };
})(typeof globalThis !== "undefined" ? globalThis : window);
