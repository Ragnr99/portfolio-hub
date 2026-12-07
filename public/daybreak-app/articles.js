// Daybreak articles: the list, filters, balance meter, reader, and saved queue.

let articles = [];
let failedSources = [];
let currentRange = "week";
let archiveInfo = "";
let savedLinks = new Set();

const RANGE_LABEL = { today: "Today", week: "Past week", month: "Past month", all: "Everything" };

const BIASES = ["left", "lean-left", "center", "lean-right", "right"];
const activeLeans = new Set(BIASES);

const RENDER_CAP = 500;  // cap DOM rows for performance; filters narrow the full set

async function loadArticles(force = false) {
    applyTheme();
    $("refresh-btn").disabled = true;
    $("list-status").innerHTML = `<span class="spinner"></span>${force ? "Refreshing…" : "Loading news…"}`;
    $("article-list").innerHTML = "";

    let data;
    try {
        data = await window.pywebview.api.get_articles(currentRange, force === true);
    } catch (e) {
        $("list-status").textContent = "Couldn't load: " + (e && e.message ? e.message : e);
        $("refresh-btn").disabled = false;
        return;
    }
    if (!data) {
        $("list-status").textContent = "No data returned from the backend.";
        $("refresh-btn").disabled = false;
        return;
    }
    $("top-date").textContent = fmtDate(data.date);
    articles = data.articles || [];
    const days = (data.history_days || 0) + 1;
    archiveInfo = `archive: ${data.archive_total} stories over ${days} day${days === 1 ? "" : "s"}`;

    if (articles.length === 0) {
        $("list-status").textContent = data.error
            ? "Couldn't load the news. Check your connection and hit Refresh."
            : "No articles found. Hit Refresh to try again.";
        $("refresh-btn").disabled = false;
        return;
    }

    failedSources = data.failed || [];
    setupFilterOptions();
    applyFilters();
    $("refresh-btn").disabled = false;
}

function setupFilterOptions() {
    const cats = [...new Set(articles.map((a) => a.category).filter(Boolean))].sort();
    const srcs = [...new Set(articles.map((a) => a.source))].sort();
    const catSel = $("cat-filter"), srcSel = $("src-filter");
    const catPrev = catSel.value, srcPrev = srcSel.value;
    catSel.innerHTML = '<option value="">All topics</option>'
        + cats.map((c) => `<option>${c}</option>`).join("");
    srcSel.innerHTML = '<option value="">All sources</option>'
        + srcs.map((s) => `<option>${s}</option>`).join("");
    catSel.value = cats.includes(catPrev) ? catPrev : "";
    srcSel.value = srcs.includes(srcPrev) ? srcPrev : "";
}

// Reliability pill from MBFC's factual-reporting rating (a third-party opinion).
function factualBadge(a) {
    const b = document.createElement("span");
    if (!a.factual) return b;
    b.className = `fact-badge fact-${a.factual}`;
    b.textContent = a.factual_label;
    const why = {
        high: "Claims are well sourced and it corrects errors.",
        mostly: "Generally accurate, with occasional misses or loose sourcing.",
        mixed: "Some claims are sourced, others are misleading or unproven.",
        low: "Often publishes false or poorly sourced claims.",
    }[a.factual];
    b.title = `${a.factual_label}: ${why} (Media Bias/Fact Check's rating of ${a.source}, an opinion, not a fact.)`;
    return b;
}

function buildRow(a) {
    const row = document.createElement("div");
    row.className = "article-row";
    row.style.setProperty("--row-bias", `var(--bias-${a.bias || "unknown"})`);
    row.title = `${a.source} — rated ${a.bias_label}`;
    row.innerHTML = `
        <div class="row-tag">
            <span class="row-source"></span>
            <span class="row-time"></span>
            <span class="row-bias"><span class="bias-dot"></span><span class="row-bias-label"></span></span>
        </div>
        <div class="row-main">
            <div class="row-title"></div>
            <div class="row-desc"></div>
        </div>`;
    row.querySelector(".row-source").textContent = a.source;
    row.querySelector(".row-time").textContent = relTime(a.iso) || a.time;
    row.querySelector(".row-bias-label").textContent = a.bias_label || "Unrated";
    row.querySelector(".row-bias").after(factualBadge(a));
    row.querySelector(".row-title").textContent = a.title;
    row.querySelector(".row-desc").textContent = a.description || "";

    if (a.coverage && a.coverage.sources >= 2) {
        const c = a.coverage;
        const cov = document.createElement("div");
        cov.className = "row-coverage";
        cov.title = "See this story from every side";
        cov.innerHTML =
            `<span class="cov-count" style="color:var(--bias-left)"><span class="bias-dot" style="background:var(--bias-left)"></span>${c.left}</span>`
          + `<span class="cov-count" style="color:var(--bias-center)"><span class="bias-dot" style="background:var(--bias-center)"></span>${c.center}</span>`
          + `<span class="cov-count" style="color:var(--bias-right)"><span class="bias-dot" style="background:var(--bias-right)"></span>${c.right}</span>`
          + `<span class="cov-see">see all sides →</span>`;
        cov.onclick = (e) => { e.stopPropagation(); openStorySides(a.link); };
        row.querySelector(".row-main").appendChild(cov);
    }

    const save = document.createElement("button");
    save.className = "row-save" + (savedLinks.has(a.link) ? " on" : "");
    save.textContent = savedLinks.has(a.link) ? "★" : "☆";
    save.title = "Save for later";
    save.onclick = async (e) => {
        e.stopPropagation();
        const on = await toggleSave(a);
        save.textContent = on ? "★" : "☆";
        save.classList.toggle("on", on);
        if (!on && document.querySelector(".view.active").id === "saved-view") openSaved();
    };
    row.appendChild(save);

    row.onclick = () => { readerReturn = document.querySelector(".view.active").id; openArticle(a); };
    return row;
}

function applyFilters() {
    const cat = $("cat-filter").value;
    const src = $("src-filter").value;
    const term = $("search").value.trim().toLowerCase();
    const counts = { left: 0, "lean-left": 0, center: 0, "lean-right": 0, right: 0 };
    const matched = [];

    for (const a of articles) {
        const hay = (a.title + " " + a.source + " " + (a.description || "")).toLowerCase();
        if (activeLeans.has(a.bias)
            && (!cat || a.category === cat)
            && (!src || a.source === src)
            && (!term || hay.includes(term))) {
            matched.push(a);
            if (counts[a.bias] !== undefined) counts[a.bias]++;
        }
    }

    const list = $("article-list");
    const frag = document.createDocumentFragment();
    matched.slice(0, RENDER_CAP).forEach((a) => frag.appendChild(buildRow(a)));
    list.innerHTML = "";
    list.appendChild(frag);
    list.scrollTop = 0;

    renderBalance(counts, matched.length);

    let status = `${RANGE_LABEL[currentRange] || ""} · ${matched.length} article${matched.length === 1 ? "" : "s"}`;
    if (matched.length > RENDER_CAP) status += ` (showing newest ${RENDER_CAP})`;
    if (archiveInfo) status += `  ·  ${archiveInfo}`;
    if (failedSources.length) status += `  ·  couldn't reach: ${failedSources.join(", ")}`;
    $("list-status").textContent = status;
}

function renderBalance(counts, shown) {
    const segs = BIASES.map((b) => {
        const pct = shown ? (counts[b] / shown * 100) : 0;
        return `<div class="balance-seg" style="width:${pct}%;background:var(--bias-${b})"></div>`;
    }).join("");
    const leftShare = shown ? Math.round((counts.left + counts["lean-left"]) / shown * 100) : 0;
    const rightShare = shown ? Math.round((counts.right + counts["lean-right"]) / shown * 100) : 0;
    const centerShare = shown ? Math.max(0, 100 - leftShare - rightShare) : 0;
    const label = shown
        ? `${leftShare}% left · ${centerShare}% center · ${rightShare}% right`
        : "no articles match";
    $("balance-meter").innerHTML =
        `<div class="balance-track">${segs}</div><div class="balance-label">${label}</div>`;
}

function syncChips() {
    document.querySelectorAll(".lean-chip").forEach((chip) => {
        chip.classList.toggle("off", !activeLeans.has(chip.dataset.bias));
    });
}

function resetFilters() {
    BIASES.forEach((b) => activeLeans.add(b));
    syncChips();
    $("cat-filter").value = "";
    $("src-filter").value = "";
    $("search").value = "";
    applyFilters();
}

// ---------- saved / read-later ----------

function updateSavedCount() {
    $("saved-btn").textContent = savedLinks.size ? `Saved (${savedLinks.size})` : "Saved";
}

async function initSaved() {
    try {
        const d = await window.pywebview.api.get_saved();
        savedLinks = new Set((d.articles || []).map((a) => a.link));
    } catch (e) {
        savedLinks = new Set();
    }
    updateSavedCount();
}

async function toggleSave(a) {
    const res = await window.pywebview.api.toggle_saved(a);
    if (res.saved) savedLinks.add(a.link); else savedLinks.delete(a.link);
    updateSavedCount();
    return res.saved;
}

async function openSaved() {
    show("saved-view");
    $("saved-body").innerHTML = '<p class="ax-none" style="padding:20px 40px">Loading…</p>';
    const d = await window.pywebview.api.get_saved();
    const body = $("saved-body");
    body.innerHTML = "";
    if (!d.articles || !d.articles.length) {
        body.innerHTML = '<p class="ax-none" style="padding:20px 40px">Nothing saved yet. Tap the ☆ on any article to save it for later.</p>';
        return;
    }
    const frag = document.createDocumentFragment();
    d.articles.forEach((a) => frag.appendChild(buildRow(a)));
    body.appendChild(frag);
}

// ---------- the reader ----------

async function openArticle(a) {
    window.pywebview.api.record_read({ bias: a.bias, source: a.source, link: a.link });
    const title = a.title || a.headline || "";
    const meta = $("reader-meta");
    meta.innerHTML = `<span class="reader-src"></span>
        <span class="reader-bias"><span class="bias-dot"></span><span class="reader-bias-label"></span></span>`;
    meta.querySelector(".reader-src").textContent = `${a.source} · ${a.day || ""} ${a.time || ""}`.trim();
    meta.querySelector(".reader-bias-label").textContent = a.bias_label || "Unrated";
    meta.appendChild(factualBadge(a));
    meta.style.setProperty("--row-bias", `var(--bias-${a.bias || "unknown"})`);
    $("reader-title").textContent = title;
    $("reader-body").innerHTML = '<p class="loading">Fetching the full article…</p>';
    $("open-original").onclick = () => window.pywebview.api.open_link(a.link);
    const rs = $("reader-save");
    const syncRS = () => {
        const on = savedLinks.has(a.link);
        rs.textContent = on ? "★ Saved" : "☆ Save";
        rs.classList.toggle("on", on);
    };
    syncRS();
    rs.onclick = async () => { await toggleSave(a); syncRS(); };
    show("reader-view");
    $("reader-view").querySelector(".reader").scrollTop = 0;

    const result = await window.pywebview.api.get_article_text(a.link);
    const body = $("reader-body");
    if (result.text) {
        body.innerHTML = "";
        result.text.split(/\n+/).forEach((para) => {
            if (para.trim()) {
                const p = document.createElement("p");
                p.textContent = para.trim();
                body.appendChild(p);
            }
        });
    } else {
        const msg = document.createElement("p");
        msg.className = "error";
        msg.textContent = (a.description ? a.description + "  " : "")
            + `(Couldn't pull the full text — ${result.error || "unknown issue"}. Use “Open original” to read it on the site.)`;
        body.innerHTML = "";
        body.appendChild(msg);
    }
}
