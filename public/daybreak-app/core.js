// Daybreak core: shared helpers, view switching, and theme.
// Load order: core.js -> articles.js -> insights.js -> markets.js -> main.js
// (plain sequential scripts sharing one scope; main.js wires events last).

const $ = (id) => document.getElementById(id);

function debounce(fn, ms) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), ms);
    };
}

const NAV_BTN = {
    "list-view": "home-btn", "hot-view": "hot-btn", "saved-view": "saved-btn",
    "across-view": "across-btn", "blindspot-view": "blindspot-btn",
    "diet-view": "diet-btn", "markets-view": "markets-btn",
};

function show(viewId) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    $(viewId).classList.add("active");
    // highlight the static top bar button for the view we're on
    Object.values(NAV_BTN).forEach((id) => $(id).classList.remove("active"));
    if (NAV_BTN[viewId]) $(NAV_BTN[viewId]).classList.add("active");
}

// Theme: "auto" follows the clock (dark late at night); "light" / "dark" are fixed.
let themeMode = "auto";

function applyTheme() {
    let dark;
    if (themeMode === "dark") dark = true;
    else if (themeMode === "light") dark = false;
    else {
        const h = new Date().getHours();
        dark = h < 6 || h >= 21;
    }
    document.body.classList.toggle("dark", dark);
    const btn = document.getElementById("theme-btn");
    if (btn) {
        btn.textContent = dark ? "☾" : "☀";  // moon / sun
        btn.title = dark ? "Switch to light mode" : "Switch to dark mode";
    }
}

function cycleTheme() {
    // flip whatever you're looking at; from then on your choice is fixed and saved
    themeMode = document.body.classList.contains("dark") ? "light" : "dark";
    applyTheme();
    try { window.pywebview.api.set_setting("theme", themeMode); } catch (e) { /* not saved, still applied */ }
}

function fmtDate(iso) {
    const d = iso ? new Date(iso + "T00:00:00") : new Date();
    return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

function relTime(iso) {
    if (!iso) return "";
    const secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (secs < 3600) return `${Math.max(1, Math.round(secs / 60))}m ago`;
    if (secs < 86400) return `${Math.round(secs / 3600)}h ago`;
    return `${Math.round(secs / 86400)}d ago`;
}

let readerReturn = "list-view";

// Leaving the reader back to Hot re-fetches it, so the story you just read clears.
function leaveReader() {
    if (readerReturn === "hot-view") openHot();
    else show(readerReturn);
}
