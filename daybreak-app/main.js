// Daybreak main: global key handling and event wiring. Loaded last.

document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" && e.key !== "Backspace") return;
    if (document.activeElement.tagName === "INPUT") return;
    const active = document.querySelector(".view.active").id;
    if (active === "reader-view") { e.preventDefault(); leaveReader(); }
    else if (active === "diet-view" || active === "blindspot-view"
             || active === "across-view" || active === "story-view"
             || active === "saved-view" || active === "markets-view"
             || active === "hot-view") {
        e.preventDefault(); show("list-view");
    }
});

window.addEventListener("pywebviewready", async () => {
    // first-run welcome: flag lives in the app's own settings store, because
    // localStorage doesn't survive relaunches (the app serves on a fresh port)
    try {
        const s = await window.pywebview.api.get_setting("welcomed");
        if (!s.value) $("welcome").hidden = false;
    } catch (e) { /* no welcome is better than a broken one */ }
    try {
        const t = await window.pywebview.api.get_setting("theme");
        if (["auto", "light", "dark"].includes(t.value)) { themeMode = t.value; applyTheme(); }
    } catch (e) { /* keep auto */ }
    await initSaved();
    loadArticles(false);
});
window.addEventListener("DOMContentLoaded", () => {
    $("welcome-btn").onclick = () => {
        $("welcome").hidden = true;
        window.pywebview.api.set_setting("welcomed", "1");
    };

    // live clock in the top bar, real seconds (one tiny text update per second)
    const tick = () => {
        const now = new Date();
        $("top-clock").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
        if (now.getSeconds() === 0) applyTheme();  // theme check once a minute
    };
    tick();
    setInterval(tick, 1000);

    $("theme-btn").onclick = cycleTheme;
    $("back-btn").onclick = leaveReader;
    $("brand").onclick = () => show("list-view");
    $("home-btn").onclick = () => show("list-view");
    show("list-view");  // sync the Home highlight on boot
    $("refresh-btn").onclick = () => { show("list-view"); loadArticles(true); };
    $("hot-btn").onclick = openHot;
    $("saved-btn").onclick = openSaved;
    $("markets-btn").onclick = () => openMarkets(false);
    $("markets-refresh").onclick = () => openMarkets(true);
    $("symbol-input").addEventListener("input", runSuggest);
    $("symbol-input").addEventListener("blur", () => setTimeout(hideSuggest, 120));
    $("symbol-input").addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" && sugItems.length) {
            e.preventDefault(); sugSel = (sugSel + 1) % sugItems.length; renderSuggest();
        } else if (e.key === "ArrowUp" && sugItems.length) {
            e.preventDefault(); sugSel = (sugSel - 1 + sugItems.length) % sugItems.length; renderSuggest();
        } else if (e.key === "Enter") {
            if (sugSel >= 0 && sugItems.length) pickSuggest(sugSel);
            else if ($("symbol-input").value.trim()) pinSymbol($("symbol-input").value.trim().toUpperCase());
        } else if (e.key === "Escape") {
            hideSuggest();
        }
    });
    document.querySelectorAll(".mkt-tab").forEach((b) => {
        b.onclick = () => { marketTab = b.dataset.tab; loadMarketTab(false); };
    });
    document.querySelectorAll(".mkt-range").forEach((b) => {
        b.onclick = () => { moverRange = b.dataset.mrange; loadMarketTab(false); };
    });
    ["mkt-sector", "mkt-direction", "mkt-sort"].forEach((id) => {
        $(id).addEventListener("change", applyMarketFilters);
    });
    $("diet-btn").onclick = openDiet;
    $("across-btn").onclick = openAcross;
    $("blindspot-btn").onclick = openBlindspots;
    // typing in the search box always searches the article list
    $("search").addEventListener("input", debounce(() => {
        if (document.querySelector(".view.active").id !== "list-view") show("list-view");
        applyFilters();
    }, 150));
    $("range-filter").addEventListener("change", (e) => { currentRange = e.target.value; loadArticles(false); });
    $("cat-filter").addEventListener("change", applyFilters);
    $("src-filter").addEventListener("change", applyFilters);
    $("reset-filters").onclick = resetFilters;
    document.querySelectorAll(".lean-chip").forEach((chip) => {
        chip.onclick = () => {
            const b = chip.dataset.bias;
            if (activeLeans.has(b)) activeLeans.delete(b);
            else activeLeans.add(b);
            chip.classList.toggle("off", !activeLeans.has(b));
            applyFilters();
        };
    });
});
