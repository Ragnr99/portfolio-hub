// Daybreak web shim: implements window.pywebview.api for the browser.
//
// The screens in ui/ call window.pywebview.api.<method>() (a Python bridge on the
// desktop). Here the same methods are answered from static JSON that a scheduled
// job publishes (see tools/export_web.py). Per-reader state (reads, saved,
// settings, theme, Balance) lives only in this browser's localStorage.
//
// Config comes from config.js (window.DAYBREAK_WEB):
//   DATA_BASE         where articles.json / insights.json / markets.json / meta.json live
//   ARTICLE_TEXT_URL  the full-text Worker endpoint; empty = summary + "Open original"
(function () {
    "use strict";
    const CFG = window.DAYBREAK_WEB || {};
    const DATA_BASE = (CFG.DATA_BASE || "").replace(/\/?$/, "/");
    const REFETCH_MS = 15 * 60 * 1000;      // never refetch the data more often than this
    const CACHE_KEY = "daybreak.cache.v1";
    const LS = "daybreak.";
    const DIET_WINDOW_DAYS = 7;
    const LEANS = ["left", "lean-left", "center", "lean-right", "right"];
    const WINDOWS = { today: 1, week: 7, month: 30, all: 30 };
    const SAVED_FIELDS = ["source", "title", "link", "bias", "bias_label", "factual", "factual_label",
        "category", "iso", "time", "day", "description"];
    const DEFAULT_WATCHLIST = ["^GSPC", "^DJI", "^IXIC", "AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "TSLA"];

    // ---------- small helpers ----------

    const lsGet = (k, d) => { try { const v = localStorage.getItem(LS + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };
    const pad = (n) => String(n).padStart(2, "0");
    const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const shortDay = (d) => d.toLocaleDateString("en-US", { weekday: "short" });

    // show times in the visitor's own timezone, same look as the desktop app
    function localize(obj) {
        if (Array.isArray(obj)) { obj.forEach(localize); return obj; }
        if (obj && typeof obj === "object") {
            if (typeof obj.iso === "string" && "time" in obj) {
                const d = new Date(obj.iso);
                if (!isNaN(d)) {
                    obj.time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
                    obj.day = `${shortDay(d)} ${d.toLocaleDateString("en-US", { month: "short" })} ${pad(d.getDate())}`;
                }
            }
            for (const k in obj) if (obj[k] && typeof obj[k] === "object") localize(obj[k]);
        }
        return obj;
    }

    // ---------- data loading with a polite cache ----------

    let mem = null;        // {fetchedAt, articles, insights, meta}
    let inflight = null;

    function announce(meta) {
        window.dispatchEvent(new CustomEvent("daybreak:data", { detail: meta }));
    }

    async function getJSON(name) {
        const r = await fetch(DATA_BASE + name);
        if (!r.ok) throw new Error(name + " -> HTTP " + r.status);
        return r.json();
    }

    async function loadData() {
        const now = Date.now();
        if (!mem) {
            try { mem = JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch (e) { mem = null; }
        }
        if (mem && now - mem.fetchedAt < REFETCH_MS) return mem;
        if (!inflight) {
            inflight = (async () => {
                try {
                    const [articles, insights, meta] = await Promise.all(
                        ["articles.json", "insights.json", "meta.json"].map(getJSON));
                    mem = { fetchedAt: Date.now(), articles, insights, meta };
                    try { localStorage.setItem(CACHE_KEY, JSON.stringify(mem)); }
                    catch (e) { /* too big or blocked: memory cache still works */ }
                } catch (e) {
                    if (!mem) throw e;      // nothing to fall back on
                    mem.fetchedAt = Date.now() - REFETCH_MS + 60 * 1000;  // stale data, retry in a minute
                }
                return mem;
            })().finally(() => { inflight = null; });
        }
        const d = await inflight;
        announce(d.meta);
        return d;
    }

    let marketsPromise = null, marketsAt = 0;
    async function loadMarkets() {
        if (!marketsPromise || Date.now() - marketsAt > REFETCH_MS) {
            marketsAt = Date.now();
            marketsPromise = getJSON("markets.json").catch((e) => { marketsPromise = null; throw e; });
        }
        return marketsPromise;
    }

    // ---------- reads / saved ----------

    const loadReads = () => lsGet("reads", []);

    function recordRead(article) {
        if (!article || typeof article !== "object") return false;
        const link = article.link || "";
        const today = dateStr(new Date());
        const reads = loadReads();
        if (reads.some((r) => r.link === link && r.date === today)) return true;
        reads.push({ ts: Date.now() / 1000, date: today, link, bias: article.bias || "unknown", source: article.source || "" });
        lsSet("reads", reads.slice(-3000));
        return true;
    }

    // ---------- balance (media diet): ported from app.py get_diet ----------

    const tally = (reads) => {
        const c = {}; LEANS.forEach((b) => (c[b] = 0));
        reads.forEach((r) => { if (r.bias in c) c[r.bias] += 1; });
        return c;
    };
    function balanceScore(c) {
        const left = c.left + c["lean-left"], center = c.center, right = c.right + c["lean-right"];
        const total = left + center + right;
        if (!total) return 0;
        const dev = [left, center, right].reduce((s, n) => s + Math.abs(n / total - 1 / 3), 0);
        return Math.round(100 * (1 - dev / (4 / 3)));
    }
    const grade = (s) => { for (const [cut, l] of [[80, "A"], [65, "B"], [50, "C"], [35, "D"]]) if (s >= cut) return l; return "F"; };
    function nudge(total, left, center, right) {
        if (total === 0) return "Open a few articles to start building your balance.";
        if (total < 5) return "Keep reading - your balance picture sharpens with a few more articles.";
        if (left - right >= 35) return "You're leaning left this week. Try a center or right-leaning source for contrast.";
        if (right - left >= 35) return "You're leaning right this week. Try a center or left-leaning source for contrast.";
        if (center >= 55) return "Heavy on center sources - a left and a right take can round out the picture.";
        return "Nicely balanced this week. This is what a balanced reading week looks like.";
    }
    const pyRound = (x) => { const f = Math.floor(x); const d = x - f; return d > 0.5 || (d === 0.5 && f % 2 === 1) ? f + 1 : f; };

    function widenSuggestions(counts, d) {
        const left = counts.left + counts["lean-left"], center = counts.center, right = counts.right + counts["lean-right"];
        const weakest = [["left", left], ["center", center], ["right", right]].reduce((m, x) => (x[1] < m[1] ? x : m))[0];
        const sideBiases = { left: ["left", "lean-left"], center: ["center"], right: ["right", "lean-right"] }[weakest];
        const cutoff = new Date(Date.now() - 3 * 86400000).toISOString();
        const recent = d.articles.filter((a) => a.iso >= cutoff);
        const idx = d.insights.side_index || {};
        const cands = recent.filter((a) => sideBiases.includes(a.bias));
        cands.sort((a, b) => (a.coverage ? 0 : 1) - (b.coverage ? 0 : 1));   // stable: newest stays first
        const picked = [], seen = new Set();
        for (const a of cands) {
            const cid = idx[a.link];
            if (cid !== undefined && seen.has(cid)) continue;
            picked.push({ source: a.source, title: a.title, link: a.link, bias: a.bias,
                bias_label: a.bias_label || "", time: a.time || "", day: a.day || "" });
            if (cid !== undefined) seen.add(cid);
            if (picked.length >= 4) break;
        }
        return { side: weakest, articles: picked };
    }

    async function getDiet() {
        const reads = loadReads();
        const today = new Date();
        const back = (n) => dateStr(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n));
        const thisStart = back(DIET_WINDOW_DAYS - 1), lastStart = back(2 * DIET_WINDOW_DAYS - 1), lastEnd = back(DIET_WINDOW_DAYS);
        const thisWeek = reads.filter((r) => (r.date || "") >= thisStart);
        const lastWeek = reads.filter((r) => (r.date || "") >= lastStart && (r.date || "") <= lastEnd);
        const counts = tally(thisWeek);
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        const left = counts.left + counts["lean-left"], right = counts.right + counts["lean-right"];
        const leftShare = total ? pyRound(left / total * 100) : 0;
        const rightShare = total ? pyRound(right / total * 100) : 0;
        const centerShare = total ? Math.max(0, 100 - leftShare - rightShare) : 0;
        const score = balanceScore(counts);
        const lastCounts = tally(lastWeek);
        let trend, lastScore;
        if (Object.values(lastCounts).reduce((a, b) => a + b, 0) === 0) { trend = "new"; lastScore = null; }
        else {
            lastScore = balanceScore(lastCounts);
            trend = score - lastScore >= 6 ? "up" : lastScore - score >= 6 ? "down" : "steady";
        }
        const daily = [];
        for (let i = DIET_WINDOW_DAYS - 1; i >= 0; i--) {
            const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
            daily.push({ label: shortDay(dt), count: thisWeek.filter((r) => r.date === dateStr(dt)).length });
        }
        const readDates = new Set(reads.map((r) => r.date));
        let streak = 0, k = 0;
        while (readDates.has(back(k))) { streak++; k++; }
        const tallyS = {};
        thisWeek.forEach((r) => { if (r.source) tallyS[r.source] = (tallyS[r.source] || 0) + 1; });
        const topSources = Object.entries(tallyS).sort((a, b) => b[1] - a[1]).slice(0, 3);
        let suggestions = { side: null, articles: [] };
        if (total) { try { suggestions = widenSuggestions(counts, await loadData()); } catch (e) { /* data unavailable */ } }
        return {
            total, counts, left_share: leftShare, center_share: centerShare, right_share: rightShare,
            score, grade: total ? grade(score) : "-", trend, last_score: lastScore, daily, streak,
            top_sources: topSources, suggestions, nudge: nudge(total, leftShare, centerShare, rightShare),
        };
    }

    // ---------- hot: read-state applied here, in the browser ----------

    async function getHot() {
        const d = await loadData();
        const pool = d.insights.hot.stories || [];
        const readTs = {};
        loadReads().forEach((r) => { if (r.link) readTs[r.link] = Math.max(readTs[r.link] || 0, +r.ts || 0); });
        const unread = [];
        let readCount = 0;
        for (const st of pool) {
            const members = st.members || [];
            const lastRead = members.reduce((m, x) => Math.max(m, readTs[x.link] || 0), 0);
            let newSources = [];
            if (lastRead) {
                const firstBy = {};
                members.forEach((x) => { if (!(x.source in firstBy) || x.first_seen < firstBy[x.source]) firstBy[x.source] = x.first_seen; });
                newSources = Object.keys(firstBy).filter((s) => firstBy[s] > lastRead).sort();
                if (newSources.length < 3) { readCount++; continue; }
            }
            const out = Object.assign({}, st);
            delete out.members;
            if (newSources.length) {
                const fresh = members.filter((x) => newSources.includes(x.source));
                const centers = fresh.filter((x) => x.bias === "center");
                const cand = centers.length ? centers : fresh;
                const rep = cand.reduce((m, x) => (x.title.length > m.title.length ? x : m), cand[0]);
                out.rep = { source: rep.source, title: rep.title, link: rep.link, bias: rep.bias,
                    bias_label: rep.bias_label, time: "", day: "", iso: rep.iso };
                out.headline = rep.title;
                localize(out.rep);
            }
            out.resurfaced = newSources.length > 0;
            out.new_sources = newSources;
            unread.push(out);
        }
        const hidden = Math.max(0, (d.insights.hot.total_all || pool.length) - pool.length);
        return { stories: unread.slice(0, 20), read_count: readCount, total_hot: readCount + unread.length + hidden };
    }

    // ---------- the api ----------

    const api = {
        async get_articles(range, refresh) {
            // the Refresh button: re-read the JSON if our copy is over 2 minutes old
            if (refresh && mem && Date.now() - mem.fetchedAt > 2 * 60 * 1000) mem.fetchedAt = 0;
            const d = await loadData();
            const days = WINDOWS[range] || 7;
            const cutoff = new Date(Date.now() - days * 86400000).toISOString();
            const list = d.articles.filter((a) => a.iso >= cutoff).slice(0, 700).map((a) => Object.assign({}, a));
            localize(list);
            return { window: range, date: dateStr(new Date()), articles: list, failed: d.meta.failed || [],
                error: null, archive_total: d.meta.article_count, history_days: d.meta.history_days };
        },
        async get_article_text(url) {
            const ep = CFG.ARTICLE_TEXT_URL || "";
            if (!ep) return { text: null, error: "the web version shows summaries only" };
            try {
                const r = await fetch(ep + (ep.includes("?") ? "&" : "?") + "url=" + encodeURIComponent(url));
                const j = await r.json();
                if (j && j.text) return { text: j.text, error: null };
                return { text: null, error: (j && j.error) || "couldn't extract readable text from this page" };
            } catch (e) { return { text: null, error: "the text service isn't reachable" }; }
        },
        async open_link(url) {
            if (typeof url === "string" && /^https?:\/\//i.test(url)) window.open(url, "_blank", "noopener");
            return true;
        },
        async get_blindspots() { const d = await loadData(); return localize(JSON.parse(JSON.stringify(d.insights.blindspots))); },
        async get_read_across() { const d = await loadData(); return localize(JSON.parse(JSON.stringify(d.insights.read_across))); },
        async get_story_sides(link) {
            const d = await loadData();
            const cid = (d.insights.side_index || {})[link];
            const s = cid === undefined ? null : d.insights.sides[String(cid)];
            return s ? localize(JSON.parse(JSON.stringify(s))) : { headline: "", left: [], center: [], right: [] };
        },
        async get_hot() { return getHot(); },
        async get_diet() { return getDiet(); },
        async record_read(article) { return recordRead(article); },
        async get_saved() { return { articles: lsGet("saved", []) }; },
        async toggle_saved(article) {
            if (!article || typeof article !== "object") return { saved: false };
            const saved = lsGet("saved", []);
            const i = saved.findIndex((s) => s.link === article.link);
            if (i >= 0) { saved.splice(i, 1); lsSet("saved", saved); return { saved: false }; }
            const entry = {};
            SAVED_FIELDS.forEach((k) => (entry[k] = article[k] === undefined ? "" : article[k]));
            entry.saved_ts = Date.now() / 1000;
            saved.unshift(entry);
            lsSet("saved", saved.slice(0, 500));
            return { saved: true };
        },
        async get_setting(key) { return { value: lsGet("setting." + key, null) }; },
        async set_setting(key, value) { lsSet("setting." + key, value); return true; },

        // ----- markets: a snapshot of the default watchlist, refreshed by the exporter -----
        async get_market_health() { const m = await loadMarkets(); if (!m.ok) throw new Error("markets unavailable"); return m.health; },
        async get_quotes() {
            const m = await loadMarkets();
            if (!m.ok) return { quotes: [], cached: false, error: "unavailable" };
            return { quotes: m.quotes, cached: true, error: null };
        },
        async get_chart(symbol, rk) {
            const m = await loadMarkets();
            const c = m.ok && m.charts && m.charts[symbol] && m.charts[symbol][rk || "1D"];
            return c || { symbol, range: rk, timestamps: [], closes: [], prev_close: null, error: "ChartNotInSnapshot" };
        },
        async get_all_stocks(rk) {
            const m = await loadMarkets();
            const r = m.ok && m.all_stocks && m.all_stocks[rk || "1D"];
            return r || { range: rk, stocks: [], sectors: [], error: "unavailable" };
        },
        async get_movers(rk) {
            const m = await loadMarkets();
            const r = m.ok && m.movers && m.movers[rk || "1D"];
            return r || { range: rk, top: [], bottom: [], error: "unavailable" };
        },
        async get_watchlist() { return { symbols: DEFAULT_WATCHLIST.slice() }; },
        async add_symbol() { return { symbols: DEFAULT_WATCHLIST.slice() }; },      // custom symbols: desktop only
        async remove_symbol() { return { symbols: DEFAULT_WATCHLIST.slice() }; },
        async search_symbols() { return { results: [] }; },
        async get_symbol_quote() { return { quote: null }; },
    };

    window.pywebview = { api };
    window.__daybreakLoadMarkets = loadMarkets;
    // hand control to the app once the page's scripts have wired up
    window.addEventListener("load", () => window.dispatchEvent(new Event("pywebviewready")));
})();
