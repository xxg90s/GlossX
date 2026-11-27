(function () {
    function activateTab(name) {
        if (name !== "vocab" && name !== "snippets") {
            name = "vocab";
        }

        document.querySelectorAll(".learning-tab").forEach((tab) => {
            tab.classList.toggle("active", tab.dataset.tab === name);
        });

        document.getElementById("learning-panel-vocab").classList.toggle("hidden", name !== "vocab");
        document.getElementById("learning-panel-snippets").classList.toggle("hidden", name !== "snippets");

        if (location.hash !== "#" + name) {
            location.hash = name;
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        const hash = location.hash.slice(1);
        activateTab(hash === "snippets" ? "snippets" : "vocab");

        document.querySelectorAll(".learning-tab").forEach((tab) => {
            tab.addEventListener("click", () => activateTab(tab.dataset.tab));
        });

        window.addEventListener("hashchange", () => {
            const next = location.hash.slice(1);
            activateTab(next === "snippets" ? "snippets" : "vocab");
        });

        document.getElementById("learning-export")?.addEventListener("click", () => {
            const tab = document.querySelector(".learning-tab.active")?.dataset.tab === "snippets"
                ? "snippets"
                : "vocab";
            const filter = tab === "snippets"
                ? (document.querySelector(".snippets-tab.active")?.dataset.filter || "all")
                : (document.querySelector(".vocab-tab.active")?.dataset.filter || "all");
            const url = new URL(browser.runtime.getURL("export.html"));
            url.searchParams.set("tab", tab);
            url.searchParams.set("filter", filter);
            window.open(url.href);
        });

        const addOverlay = document.getElementById("learning-add-overlay");
        const addInput = document.getElementById("learning-add-input");
        const addResult = document.getElementById("learning-add-result");
        const addSubmit = document.getElementById("learning-add-submit");

        function openAddPanel() {
            if (!addOverlay) return;
            addResult?.classList.add("hidden");
            if (addResult) addResult.textContent = "";
            if (addInput) addInput.value = "";
            addOverlay.classList.remove("hidden");
            addInput?.focus();
        }

        function closeAddPanel() {
            addOverlay?.classList.add("hidden");
        }

        document.getElementById("learning-add")?.addEventListener("click", openAddPanel);
        document.getElementById("learning-add-close")?.addEventListener("click", closeAddPanel);
        document.getElementById("learning-add-cancel")?.addEventListener("click", closeAddPanel);
        addOverlay?.addEventListener("click", (event) => {
            if (event.target === addOverlay) closeAddPanel();
        });

        addSubmit?.addEventListener("click", async () => {
            const batch = window.GlossX?.BatchImport;
            if (!batch?.parse || !batch.importEntries) {
                if (addResult) {
                    addResult.classList.remove("hidden");
                    addResult.textContent = "批量新增不可用，请重新加载学习页。";
                }
                return;
            }

            const parsed = batch.parse(addInput?.value || "");
            if (!parsed.entries.length && !parsed.unrecognized.length) {
                if (addResult) {
                    addResult.classList.remove("hidden");
                    addResult.textContent = "请先粘贴要新增的内容。";
                }
                return;
            }

            addSubmit.disabled = true;
            try {
                const summary = parsed.entries.length
                    ? await batch.importEntries(parsed.entries)
                    : { added: 0, skipped: 0, failed: 0 };
                const parts = [
                    `新增 ${summary.added}`,
                    `跳过 ${summary.skipped}`,
                    `无法识别 ${parsed.unrecognized.length}`
                ];
                if (summary.failed) parts.push(`失败 ${summary.failed}`);
                if (addResult) {
                    addResult.classList.remove("hidden");
                    addResult.textContent = parts.join(" · ");
                }
                if (summary.added > 0 && addInput) {
                    addInput.value = "";
                }
            } catch (error) {
                if (addResult) {
                    addResult.classList.remove("hidden");
                    addResult.textContent = `导入失败：${error?.message || error}`;
                }
            } finally {
                addSubmit.disabled = false;
            }
        });

        const epoch = Date.now();
        browser.storage.local.set({
            icloudSyncRequest: { epoch, at: Date.now() }
        }).then(() => {
            return browser.runtime.sendMessage({ type: "icloudSyncNow", epoch });
        }).catch(() => {});
    });
})();
