// Shared (Extension)/Resources/lib/snippet-utils.js
(function (global) {
    const PHRASE_MAX_WORDS = 12;

    function normalizeText(value) {
        return String(value || "").replace(/\s+/g, " ").trim();
    }

    function countWords(text) {
        const normalized = normalizeText(text);
        if (!normalized) return 0;
        return normalized.split(/\s+/).filter(Boolean).length;
    }

    function comparableText(value) {
        return normalizeText(value)
            .toLowerCase()
            .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
    }

    function compactChinese(value) {
        return normalizeText(value).replace(/[。！？…!?]+$/g, "");
    }

    function selectionCoversSentence(text, fullEnglish) {
        const selected = comparableText(text);
        const full = comparableText(fullEnglish);
        return !!selected && !!full && selected === full;
    }

    function detectType(text, fullEnglish) {
        if (selectionCoversSentence(text, fullEnglish)) return "sentence";
        return countWords(text) <= PHRASE_MAX_WORDS ? "phrase" : "excerpt";
    }

    function buildSnippetId(text, hostname) {
        const key = `${normalizeText(text).toLowerCase()}|${String(hostname || "").toLowerCase()}`;
        let hash = 0;
        for (let i = 0; i < key.length; i += 1) {
            hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
        }
        return `snip_${Math.abs(hash).toString(36)}`;
    }

    function isValidSelection(text) {
        const normalized = normalizeText(text);
        if (normalized.length < 2) return false;
        return /[a-zA-Z]/.test(normalized);
    }

    function resolveTranslationFromContext(text, context) {
        const fullZh = normalizeText(context?.fullChinese);
        if (!fullZh || !selectionCoversSentence(text, context?.fullEnglish)) return null;
        return fullZh;
    }

    function clipSelectionText(raw, fullEnglish, fullChinese) {
        let text = normalizeText(raw);
        const chinese = normalizeText(fullChinese);
        const english = normalizeText(fullEnglish);
        if (chinese && text.includes(chinese)) {
            text = normalizeText(text.split(chinese).join(" "));
        }
        if (english && !/[\u4e00-\u9fff]/.test(english) && /[\u4e00-\u9fff]/.test(text)) {
            text = normalizeText(text.replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/g, " "));
        }
        return text;
    }

    function isFullSentenceEcho(text, translation, context) {
        const fullZh = compactChinese(context?.fullChinese);
        const translated = compactChinese(translation);
        if (!fullZh || !translated) return false;
        if (selectionCoversSentence(text, context?.fullEnglish)) return false;
        return translated === fullZh;
    }

    function needsOtherMeanings(text) {
        const count = countWords(text);
        return count > 0 && count < 6;
    }

    function splitGlossPieces(values) {
        const list = Array.isArray(values) ? values : [values];
        return list.flatMap((item) => String(item || "").split(/[;；、]+/));
    }

    function filterOtherMeanings(raw, pageTranslation, fullChinese) {
        const pieces = splitGlossPieces(raw);
        const TN = global.GlossX?.TextNormalize;
        const normalized = TN?.normalizeDefinitionsFromAi
            ? TN.normalizeDefinitionsFromAi(pieces)
            : pieces
                .map((item) => normalizeText(item))
                .filter((item) => /[\u4e00-\u9fff]/.test(item) && !/[A-Za-z]/.test(item));
        const excluded = new Set(
            splitGlossPieces([pageTranslation])
                .map((item) => compactChinese(item))
                .filter(Boolean)
        );
        const full = compactChinese(fullChinese);
        if (full) excluded.add(full);
        const kept = [];
        normalized.forEach((item) => {
            if (kept.length >= 4) return;
            if (/[A-Za-z]/.test(item)) return;
            const compact = compactChinese(item);
            const chars = (compact.match(/[\u4e00-\u9fff]/g) || []).length;
            if (chars < 2 || chars > 12) return;
            if (excluded.has(compact) || kept.includes(compact)) return;
            kept.push(compact);
        });
        return kept;
    }

    function buildOtherMeaningsPrompt(text, pageTranslation) {
        return [
            "You are an English teacher for Chinese learners in Mainland China.",
            `English: ${text}`,
            `Meaning already shown for this context: ${pageTranslation}`,
            "Give 2-4 OTHER common meanings of this English word or short phrase.",
            "Each meaning is a short Simplified Chinese gloss of 2-12 Chinese characters.",
            "Do not repeat the meaning already shown.",
            "Do not include English, example sentences, or explanations.",
            'Return ONLY JSON: {"meanings":["简体中文释义1","简体中文释义2"]}'
        ].join("\n");
    }

    global.GlossX = global.GlossX || {};
    global.GlossX.SnippetUtils = {
        normalizeText,
        countWords,
        comparableText,
        selectionCoversSentence,
        detectType,
        buildSnippetId,
        isValidSelection,
        resolveTranslationFromContext,
        clipSelectionText,
        isFullSentenceEcho,
        needsOtherMeanings,
        filterOtherMeanings,
        buildOtherMeaningsPrompt,
        PHRASE_MAX_WORDS
    };
})(typeof globalThis !== "undefined" ? globalThis : window);
