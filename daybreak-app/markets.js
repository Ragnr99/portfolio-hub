// Daybreak markets: tabs, favorites, movers, charts, and the symbol type-ahead.

// ---------- markets: tabs, favorites, movers ----------

let marketTab = "health";   // 'health' | 'all' | 'fav' | 'movers'
let allStocks = [];         // the browseable universe, filtered client-side
let moverRange = "1D";      // '1D' | '1W' | '1M' | '1Y'
let favSet = new Set();
let pinnedQuote = null;     // last search pick, shown above the tab
let marketSeq = 0;          // ignore stale tab loads

const RANGE_SUFFIX = { "1D": "today", "1W": "past week", "1M": "past month", "1Y": "past year" };

async function openMarkets(refresh) {
    show("markets-view");
    loadMarketTab(refresh === true);
}

// One line under the list explaining what the tab you're on actually shows.
const MARKET_NOTES = {
    health: "One reading of the whole market, built on this PC from free delayed quotes: "
          + "~90 large caps for breadth, sectors and trend, plus the major indices, the VIX, "
          + "and where money is hiding. Nothing here is advice, and nothing leaves your PC.",
    map: "Every tracked company as one tile, sized by its share of the tracked market cap and "
       + "shaded green to red by its move. Big green blocks mean the money is up; a green "
       + "scatter around red giants means it isn't. Click any tile to pull up that stock.",
    all: "Every tracked large cap over the range you pick. Sorted by market share by default, "
       + "so the list reads top to bottom by how much each name actually moves the market "
       + "rather than by whatever gained most. Tap the ★ on any row to keep it in Favorites.",
    movers: "The whole market's biggest moves today, from a live screener — small caps included, "
          + "not just the tracked large caps.",
    fav: "The symbols you've starred. Search any stock, fund or index above and tap its ★.",
};

function syncMarketTabs() {
    document.querySelectorAll(".mkt-tab").forEach((b) =>
        b.classList.toggle("on", b.dataset.tab === marketTab));
    $("mkt-ranges").classList.toggle("show", marketTab === "all" || marketTab === "map");
    $("mkt-filters").classList.toggle("show", marketTab === "all");
    document.querySelectorAll(".mkt-range").forEach((b) =>
        b.classList.toggle("on", b.dataset.mrange === moverRange));
    $("markets-note").textContent = MARKET_NOTES[marketTab] || "";
    // the treemap wants more room than the reading column gives
    document.querySelector(".markets").classList.toggle("wide", marketTab === "map");
}

function applyMarketFilters() {
    const sector = $("mkt-sector").value;
    const dir = $("mkt-direction").value;
    const sort = $("mkt-sort").value;
    let rows = allStocks.filter((r) =>
        (!sector || r.sector === sector)
        && (dir !== "up" || r.change_pct > 0)
        && (dir !== "down" || r.change_pct < 0));
    // default 'cap': biggest share of the market first, so the list reads top to
    // bottom by how much each name actually matters - and doesn't open as a wall
    // of green. Stocks with no cap available fall to the end, in universe order.
    if (sort === "cap") {
        rows = [...rows].sort((a, b) =>
            (b.market_cap || 0) - (a.market_cap || 0) || a.rank - b.rank);
    } else if (sort === "loss") rows = [...rows].sort((a, b) => a.change_pct - b.change_pct);
    else if (sort === "az") rows = [...rows].sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "price") rows = [...rows].sort((a, b) => b.price - a.price);

    const body = $("markets-body");
    body.innerHTML = "";
    expandedSymbol = null;
    $("mkt-count").textContent = `${rows.length} of ${allStocks.length} stocks`;
    if (!rows.length) {
        body.innerHTML = '<p class="ax-none">No stocks match those filters.</p>';
        return;
    }
    rows.forEach((q) => body.appendChild(buildQuoteRow(q, moverRange)));
}

async function loadMarketTab(refresh) {
    syncMarketTabs();
    renderPinned();
    expandedSymbol = null;
    const body = $("markets-body");
    body.innerHTML = '<p class="ax-none">Loading…</p>';
    const seq = ++marketSeq;

    try {
        const wl = await window.pywebview.api.get_watchlist();
        favSet = new Set(wl.symbols || []);
    } catch (e) { /* keep the old set */ }
    if (seq !== marketSeq) return;

    if (marketTab === "health") {
        loadHealth(body, refresh);
        return;
    }

    if (marketTab === "map") {
        loadMap(body, refresh);
        return;
    }

    if (marketTab === "all") {
        const d = await window.pywebview.api.get_all_stocks(moverRange, refresh);
        if (seq !== marketSeq) return;
        if (d.error) { body.innerHTML = '<p class="ax-none">Couldn\'t load stocks right now. Try Refresh.</p>'; return; }
        allStocks = d.stocks || [];
        const sel = $("mkt-sector");
        const prev = sel.value;
        sel.innerHTML = '<option value="">All sectors</option>'
            + (d.sectors || []).map((s) => `<option>${s}</option>`).join("");
        sel.value = (d.sectors || []).includes(prev) ? prev : "";
        applyMarketFilters();
        return;
    }

    if (marketTab === "fav") {
        const d = await window.pywebview.api.get_quotes(refresh);
        if (seq !== marketSeq) return;
        if (d.error) { body.innerHTML = '<p class="ax-none">Couldn\'t load quotes right now. Try Refresh.</p>'; return; }
        const rows = d.quotes || [];
        body.innerHTML = "";
        if (!rows.length) {
            body.innerHTML = '<p class="ax-none">No favorites yet. Search any stock above and tap the ★ to keep it here.</p>';
            return;
        }
        rows.forEach((q) => body.appendChild(buildQuoteRow(q, "1D")));
        return;
    }

    // Market Movers: the whole market's biggest day moves (not just the
    // browseable universe - the screener catches small caps too)
    const d = await window.pywebview.api.get_movers("1D", refresh);
    if (seq !== marketSeq) return;
    if (d.error) { body.innerHTML = '<p class="ax-none">Couldn\'t load movers right now. Try Refresh.</p>'; return; }
    body.innerHTML = "";
    const section = (label, cls, rows) => {
        const h = document.createElement("div");
        h.className = `bs-section-title ${cls}`;
        h.textContent = label;
        body.appendChild(h);
        if (!rows.length) {
            const e = document.createElement("p");
            e.className = "ax-none";
            e.textContent = "Nothing to show right now.";
            body.appendChild(e);
            return;
        }
        rows.forEach((q) => body.appendChild(buildQuoteRow(q, "1D")));
    };
    section("Today's biggest gainers · market-wide", "gain", d.top || []);
    section("Today's biggest losers · market-wide", "loss", d.bottom || []);
}

function renderPinned() {
    const box = $("market-pinned");
    box.innerHTML = "";
    if (pinnedQuote) box.appendChild(buildQuoteRow(pinnedQuote, "1D"));
}

async function toggleFavorite(symbol, btn) {
    const method = favSet.has(symbol) ? "remove_symbol" : "add_symbol";
    const d = await window.pywebview.api[method](symbol);
    favSet = new Set(d.symbols || []);
    if (marketTab === "fav") loadMarketTab(false);
    else document.querySelectorAll(".quote-star").forEach((b) => {
        if (b.dataset.symbol === symbol) {
            const on = favSet.has(symbol);
            b.textContent = on ? "★" : "☆";
            b.classList.toggle("on", on);
        }
    });
}

async function pinSymbol(symbol) {
    hideSuggest();
    $("symbol-input").value = "";
    show("markets-view");
    $("market-pinned").innerHTML = '<p class="ax-none">Looking up ' + symbol + "…</p>";
    const d = await window.pywebview.api.get_symbol_quote(symbol);
    pinnedQuote = d.quote || null;
    if (!pinnedQuote) {
        $("market-pinned").innerHTML = '<p class="ax-none">Couldn\'t find a quote for ' + symbol + ".</p>";
        return;
    }
    renderPinned();
}

// ---------- market charts ----------

let expandedSymbol = null;   // which quote row is expanded
let chartRange = "1D";       // sticky for the session
const CHART_RANGES = ["1D", "5D", "1M", "6M", "1Y"];

function trendColor(delta) {
    return delta > 0 ? "var(--gain)" : delta < 0 ? "var(--loss)" : "var(--ink-soft)";
}

// Tiny inline sparkline: today's closes, dotted baseline at previous close.
function sparkSVG(q) {
    const pts = q.spark || [];
    if (pts.length < 2) return "";
    const W = 120, H = 34, PAD = 2;
    let lo = Math.min(...pts), hi = Math.max(...pts);
    if (q.prev_close != null) { lo = Math.min(lo, q.prev_close); hi = Math.max(hi, q.prev_close); }
    if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    const x = (i) => PAD + i / (pts.length - 1) * (W - 2 * PAD);
    const y = (v) => H - PAD - (v - lo) / (hi - lo) * (H - 2 * PAD);
    const path = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const color = trendColor(q.change);
    const base = q.prev_close != null
        ? `<line x1="${PAD}" x2="${W - PAD}" y1="${y(q.prev_close).toFixed(1)}" y2="${y(q.prev_close).toFixed(1)}"
             stroke="var(--ink-soft)" stroke-width="1" stroke-dasharray="2 3" opacity="0.5"/>` : "";
    return `<svg class="quote-spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"
        role="img" aria-label="today's trend">${base}
        <path d="${path}" fill="none" stroke="${color}" stroke-width="1.5"
            stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function fmtStamp(secs, range) {
    const d = new Date(secs * 1000);
    if (range === "1D") return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    if (range === "5D") return d.toLocaleString(undefined, { weekday: "short", hour: "numeric" });
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function fmtPrice(v) {
    return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// The expanded chart: 2px line, 3 recessive gridlines, crosshair + tooltip on hover.
function renderChart(panel, chart) {
    const wrap = panel.querySelector(".chart-wrap");
    const stamps = chart.timestamps || [], closes = chart.closes || [];
    if (chart.error || closes.length < 2) {
        wrap.innerHTML = '<p class="ax-none">Couldn\'t load this chart right now.</p>';
        panel.querySelector(".chart-period").textContent = "";
        return;
    }

    const W = Math.max(360, wrap.clientWidth || 640), H = 190;
    const M = { top: 10, right: 62, bottom: 24, left: 6 };
    const first = chart.range === "1D" && chart.prev_close != null ? chart.prev_close : closes[0];
    const last = closes[closes.length - 1];
    let lo = Math.min(...closes), hi = Math.max(...closes);
    if (chart.range === "1D" && chart.prev_close != null) {
        lo = Math.min(lo, chart.prev_close); hi = Math.max(hi, chart.prev_close);
    }
    const padV = (hi - lo || 1) * 0.06;
    lo -= padV; hi += padV;
    const x = (i) => M.left + i / (closes.length - 1) * (W - M.left - M.right);
    const y = (v) => M.top + (1 - (v - lo) / (hi - lo)) * (H - M.top - M.bottom);

    const delta = last - first;
    const color = trendColor(delta);

    // 3 evenly spaced gridlines with right-side price labels (text tokens, not series color)
    let grid = "";
    for (let g = 0; g < 3; g++) {
        const v = lo + (g + 0.5) / 3 * (hi - lo);
        grid += `<line x1="${M.left}" x2="${W - M.right}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"
                    class="chart-grid"/>
                 <text x="${W - M.right + 8}" y="${(y(v) + 4).toFixed(1)}" class="chart-tick">${fmtPrice(v)}</text>`;
    }
    const baseline = chart.range === "1D" && chart.prev_close != null
        ? `<line x1="${M.left}" x2="${W - M.right}" y1="${y(chart.prev_close).toFixed(1)}"
             y2="${y(chart.prev_close).toFixed(1)}" stroke="var(--ink-soft)" stroke-width="1"
             stroke-dasharray="3 4" opacity="0.55"/>` : "";

    const line = closes.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const area = `${line}L${x(closes.length - 1).toFixed(1)},${(H - M.bottom).toFixed(1)}`
               + `L${x(0).toFixed(1)},${(H - M.bottom).toFixed(1)}Z`;

    wrap.innerHTML = `
        <svg class="chart-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
            ${grid}${baseline}
            <path d="${area}" fill="${color}" opacity="0.07"/>
            <path d="${line}" fill="none" stroke="${color}" stroke-width="2"
                stroke-linejoin="round" stroke-linecap="round"/>
            <line class="chart-cross" y1="${M.top}" y2="${H - M.bottom}" stroke="var(--ink-soft)"
                stroke-width="1" stroke-dasharray="2 3" style="display:none"/>
            <circle class="chart-dot" r="3.5" fill="${color}" stroke="var(--paper)" stroke-width="2"
                style="display:none"/>
            <text x="${M.left}" y="${H - 7}" class="chart-tick">${fmtStamp(stamps[0], chart.range)}</text>
            <text x="${W - M.right}" y="${H - 7}" text-anchor="end" class="chart-tick">${fmtStamp(stamps[stamps.length - 1], chart.range)}</text>
        </svg>
        <div class="chart-tooltip" style="display:none"></div>`;

    const sign = delta >= 0 ? "+" : "";
    const pct = first ? (delta / first * 100) : 0;
    const arrow = delta > 0 ? "▲ " : delta < 0 ? "▼ " : "";
    const periodLabel = { "1D": "today", "5D": "past 5 days", "1M": "past month",
                          "6M": "past 6 months", "1Y": "past year" }[chart.range] || "";
    const period = panel.querySelector(".chart-period");
    period.textContent = `${arrow}${sign}${fmtPrice(delta)} (${sign}${pct.toFixed(2)}%) ${periodLabel}`;
    period.style.color = color;

    // hover layer: nearest-point crosshair + tooltip
    const svg = wrap.querySelector(".chart-svg");
    const cross = svg.querySelector(".chart-cross");
    const dot = svg.querySelector(".chart-dot");
    const tip = wrap.querySelector(".chart-tooltip");
    svg.addEventListener("mousemove", (e) => {
        const r = svg.getBoundingClientRect();
        const mx = (e.clientX - r.left) * (W / r.width);
        const i = Math.max(0, Math.min(closes.length - 1,
            Math.round((mx - M.left) / (W - M.left - M.right) * (closes.length - 1))));
        const px = x(i), py = y(closes[i]);
        cross.setAttribute("x1", px); cross.setAttribute("x2", px);
        cross.style.display = "";
        dot.setAttribute("cx", px); dot.setAttribute("cy", py);
        dot.style.display = "";
        tip.textContent = `${fmtStamp(stamps[i], chart.range)} · ${fmtPrice(closes[i])}`;
        tip.style.display = "";
        const scale = r.width / W;
        const tipW = tip.offsetWidth || 90;
        tip.style.left = Math.max(0, Math.min(r.width - tipW, px * scale - tipW / 2)) + "px";
        tip.style.top = Math.max(0, py * (r.height / H) - 34) + "px";
    });
    svg.addEventListener("mouseleave", () => {
        cross.style.display = "none"; dot.style.display = "none"; tip.style.display = "none";
    });
}

async function loadChart(panel, symbol) {
    panel.querySelector(".chart-wrap").innerHTML = '<p class="ax-none">Loading chart…</p>';
    const chart = await window.pywebview.api.get_chart(symbol, chartRange);
    if (expandedSymbol !== symbol) return;  // collapsed while fetching
    panel.querySelectorAll(".chart-range").forEach((b) =>
        b.classList.toggle("on", b.dataset.range === chartRange));
    renderChart(panel, chart);
}

function buildChartPanel(symbol) {
    const panel = document.createElement("div");
    panel.className = "quote-chart";
    panel.innerHTML = `
        <div class="chart-head">
            <div class="chart-ranges">${CHART_RANGES.map((r) =>
                `<button class="chart-range" data-range="${r}">${r}</button>`).join("")}</div>
            <span class="chart-period"></span>
        </div>
        <div class="chart-wrap"></div>`;
    panel.querySelectorAll(".chart-range").forEach((b) => {
        b.onclick = (e) => {
            e.stopPropagation();
            chartRange = b.dataset.range;
            loadChart(panel, symbol);
        };
    });
    panel.onclick = (e) => e.stopPropagation();
    loadChart(panel, symbol);
    return panel;
}

function toggleChart(row, symbol) {
    const open = row.nextElementSibling && row.nextElementSibling.classList.contains("quote-chart");
    document.querySelectorAll(".quote-chart").forEach((p) => p.remove());
    document.querySelectorAll(".quote-row.open").forEach((r) => r.classList.remove("open"));
    if (open) { expandedSymbol = null; return; }
    expandedSymbol = symbol;
    row.classList.add("open");
    row.after(buildChartPanel(symbol));
}

function buildQuoteRow(q, rangeKey) {
    const dir = q.change > 0 ? "up" : q.change < 0 ? "down" : "";
    const arrow = q.change > 0 ? "▲ " : q.change < 0 ? "▼ " : "";
    const sign = q.change >= 0 ? "+" : "";
    const suffix = rangeKey && rangeKey !== "1D" ? " " + RANGE_SUFFIX[rangeKey] : "";
    const row = document.createElement("div");
    row.className = "quote-row";
    row.title = "Click for the chart";
    row.innerHTML = `
        <div class="quote-main">
            <span class="quote-symbol"></span>
            <span class="quote-name"></span>
        </div>
        ${sparkSVG(q)}
        <div class="quote-nums">
            <span class="quote-price"></span>
            <span class="quote-change ${dir}"></span>
        </div>
        <button class="quote-star" title="Favorite"></button>`;
    row.querySelector(".quote-symbol").textContent = q.symbol.replace(/^\^/, "");
    row.querySelector(".quote-name").textContent = q.weight_pct
        ? `${q.name} · ${q.weight_pct}% of tracked market`
        : q.name;
    row.querySelector(".quote-price").textContent = fmtPrice(q.price);
    row.querySelector(".quote-change").textContent =
        `${arrow}${sign}${q.change.toFixed(2)} (${sign}${q.change_pct.toFixed(2)}%)${suffix}`;
    const star = row.querySelector(".quote-star");
    const on = favSet.has(q.symbol);
    star.textContent = on ? "★" : "☆";
    star.classList.toggle("on", on);
    star.dataset.symbol = q.symbol;
    star.onclick = (e) => { e.stopPropagation(); toggleFavorite(q.symbol, star); };
    row.onclick = () => toggleChart(row, q.symbol);
    return row;
}

// ---------- symbol type-ahead ----------

let sugItems = [], sugSel = -1, sugSeq = 0;

function hideSuggest() {
    sugItems = []; sugSel = -1;
    const d = $("symbol-suggest");
    d.classList.remove("open");
    d.innerHTML = "";
}

function renderSuggest() {
    const d = $("symbol-suggest");
    d.innerHTML = "";
    sugItems.forEach((s, i) => {
        const row = document.createElement("div");
        row.className = "sug-row" + (i === sugSel ? " sel" : "");
        row.innerHTML = '<span class="sug-sym"></span><span class="sug-name"></span><span class="sug-tag"></span>';
        row.querySelector(".sug-sym").textContent = s.symbol.replace(/^\^/, "");
        row.querySelector(".sug-name").textContent = s.name;
        row.querySelector(".sug-tag").textContent = s.exchange || s.type || "";
        // mousedown (not click) so it fires before the input's blur hides the list
        row.onmousedown = (e) => { e.preventDefault(); pickSuggest(i); };
        d.appendChild(row);
    });
    d.classList.toggle("open", sugItems.length > 0);
}

async function pickSuggest(i) {
    const s = sugItems[i];
    if (!s) return;
    pinSymbol(s.symbol);
}

const runSuggest = debounce(async () => {
    const q = $("symbol-input").value.trim();
    if (q.length < 2) { hideSuggest(); return; }
    const seq = ++sugSeq;
    const d = await window.pywebview.api.search_symbols(q);
    if (seq !== sugSeq) return;  // a newer query is in flight
    if ($("symbol-input").value.trim() !== q) return;
    sugItems = d.results || [];
    sugSel = sugItems.length ? 0 : -1;
    renderSuggest();
}, 250);
