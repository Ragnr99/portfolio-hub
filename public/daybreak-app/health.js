// Daybreak market health: the Overview tab. One 0-100 reading of the day's
// market, the five pillars behind it, and the breadth/sector/index evidence.
//
// Color rule for this file: the only palette in play is the app's diverging
// gain/loss pair with the card surface as its neutral midpoint - one hue per
// arm, no rainbow. That pair measures deutan ΔE 6.4, which is only legal with
// secondary encoding, so every colored mark here also carries a signed number,
// an arrow, or a word. Nothing on this page means anything by color alone, and
// every value is printed as text, so the page is its own table view.

const HEALTH_BANDS = [
    [0, "Risk-off"], [20, "Under pressure"], [40, "Mixed"], [60, "Healthy"], [80, "Strong"],
];

// Fill for a signed magnitude: the card surface at zero, one hue per arm.
// Capped well short of full strength so --ink stays legible on top of it.
function divergingFill(value, full) {
    const t = Math.min(1, Math.abs(value) / full);
    if (t < 0.04) return "var(--card-bg)";
    const hue = value > 0 ? "var(--gain)" : "var(--loss)";
    return `color-mix(in srgb, ${hue} ${Math.round(10 + t * 35)}%, var(--card-bg))`;
}

// A pillar score is 0-100 with 50 as neutral, so it reads as polarity too.
function scoreColor(v) {
    return v >= 55 ? "var(--gain)" : v <= 45 ? "var(--loss)" : "var(--ink-soft)";
}

function signed(v, digits) {
    return (v >= 0 ? "+" : "") + v.toFixed(digits === undefined ? 2 : digits);
}

function arcPath(cx, cy, r, a0, a1) {
    const p = (deg) => [cx + r * Math.cos(deg * Math.PI / 180),
                        cy + r * Math.sin(deg * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0.toFixed(1)},${y0.toFixed(1)}`
         + `A${r},${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
}

// Hero dial. The number inside is the real carrier; the arc is reinforcement.
function scoreGauge(score) {
    const W = 176, H = 106, CX = 88, CY = 94, R = 70, SW = 13;
    const value = score == null ? 0 : score;
    const color = score == null ? "var(--ink-soft)" : scoreColor(value);
    const end = 180 + value / 100 * 180;
    return `<svg class="mh-gauge" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"
            role="img" aria-label="market health ${score == null ? "unavailable" : score + " out of 100"}">
        <path d="${arcPath(CX, CY, R, 180, 360)}" fill="none" stroke="var(--hairline)"
            stroke-width="${SW}" stroke-linecap="round"/>
        ${value > 0 ? `<path d="${arcPath(CX, CY, R, 180, end)}" fill="none" stroke="${color}"
            stroke-width="${SW}" stroke-linecap="round"/>` : ""}
        <text x="${CX}" y="${CY - 14}" class="mh-gauge-num">${score == null ? "—" : score}</text>
        <text x="${CX}" y="${CY + 4}" class="mh-gauge-sub">out of 100</text>
    </svg>`;
}

// Day-by-day history of the reading. Line chart, so it gets a crosshair.
function renderTrend(wrap, history) {
    const rows = (history || []).filter((r) => typeof r.score === "number");
    if (rows.length < 2) {
        wrap.innerHTML = `<p class="mh-trend-empty">${rows.length ? "One day" : "Nothing"}
            logged so far — the line starts once there are two readings to join.</p>`;
        return;
    }
    const W = Math.max(320, wrap.clientWidth || 560), H = 104;
    const M = { top: 12, right: 34, bottom: 18, left: 4 };

    // Fit the axis to the data, not to 0-100: day-to-day health moves a few
    // points, and on a full-range axis that reads as a flat line. Both ends are
    // labelled, and the neutral-50 line is drawn whenever it's in view, so the
    // zoomed scale can't be mistaken for a bigger swing than it is.
    const scores = rows.map((r) => r.score);
    let lo = Math.min(...scores), hi = Math.max(...scores);
    const pad = Math.max(4, (hi - lo) * 0.25);
    lo = Math.max(0, Math.floor(lo - pad));
    hi = Math.min(100, Math.ceil(hi + pad));
    if (hi - lo < 12) { lo = Math.max(0, hi - 12); hi = Math.min(100, lo + 12); }

    const x = (i) => M.left + i / (rows.length - 1) * (W - M.left - M.right);
    const y = (v) => M.top + (1 - (v - lo) / (hi - lo)) * (H - M.top - M.bottom);
    const line = rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.score).toFixed(1)}`).join("");
    const last = rows[rows.length - 1];
    const color = scoreColor(last.score);
    const area = `${line}L${x(rows.length - 1).toFixed(1)},${(H - M.bottom).toFixed(1)}`
               + `L${x(0).toFixed(1)},${(H - M.bottom).toFixed(1)}Z`;
    const tick = (v) => `<text x="${W - M.right + 6}" y="${(y(v) + 4).toFixed(1)}"
        class="chart-tick">${v}</text>`;
    const neutral = lo < 50 && hi > 50
        ? `<line x1="${M.left}" x2="${W - M.right}" y1="${y(50).toFixed(1)}" y2="${y(50).toFixed(1)}"
             class="chart-grid" stroke-dasharray="3 4"/>${tick(50)}` : "";

    wrap.innerHTML = `
        <svg class="mh-trend-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
            ${neutral}${tick(hi)}${tick(lo)}
            <path d="${area}" fill="${color}" opacity="0.07"/>
            <path d="${line}" fill="none" stroke="${color}" stroke-width="2"
                stroke-linejoin="round" stroke-linecap="round"/>
            <circle cx="${x(rows.length - 1).toFixed(1)}" cy="${y(last.score).toFixed(1)}" r="3.5"
                fill="${color}" stroke="var(--paper)" stroke-width="2"/>
            <text x="${M.left}" y="${H - 5}" class="chart-tick">${
                new Date(rows[0].date + "T00:00:00").toLocaleDateString(undefined,
                    { month: "short", day: "numeric" })}</text>
            <text x="${W - M.right}" y="${H - 5}" text-anchor="end" class="chart-tick">today</text>
            <line class="mh-cross" y1="${M.top}" y2="${H - M.bottom}" stroke="var(--ink-soft)"
                stroke-width="1" stroke-dasharray="2 3" style="display:none"/>
            <circle class="mh-dot" r="3.5" fill="var(--ink)" stroke="var(--paper)"
                stroke-width="2" style="display:none"/>
        </svg>
        <div class="chart-tooltip" style="display:none"></div>`;

    const svg = wrap.querySelector(".mh-trend-svg");
    const cross = svg.querySelector(".mh-cross");
    const dot = svg.querySelector(".mh-dot");
    const tip = wrap.querySelector(".chart-tooltip");
    svg.addEventListener("mousemove", (e) => {
        const r = svg.getBoundingClientRect();
        const mx = (e.clientX - r.left) * (W / r.width);
        const i = Math.max(0, Math.min(rows.length - 1,
            Math.round((mx - M.left) / (W - M.left - M.right) * (rows.length - 1))));
        const px = x(i), py = y(rows[i].score);
        cross.setAttribute("x1", px); cross.setAttribute("x2", px); cross.style.display = "";
        dot.setAttribute("cx", px); dot.setAttribute("cy", py); dot.style.display = "";
        const d = new Date(rows[i].date + "T00:00:00");
        tip.textContent = `${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })} · `
            + `${rows[i].score} ${rows[i].label || ""}`.trim();
        tip.style.display = "";
        const scale = r.width / W;
        const tipW = tip.offsetWidth || 100;
        tip.style.left = Math.max(0, Math.min(r.width - tipW, px * scale - tipW / 2)) + "px";
        tip.style.top = Math.max(0, py * (r.height / H) - 32) + "px";
    });
    svg.addEventListener("mouseleave", () => {
        cross.style.display = "none"; dot.style.display = "none"; tip.style.display = "none";
    });
}

function trendDelta(history) {
    const rows = (history || []).filter((r) => typeof r.score === "number");
    if (rows.length < 2) return "";
    const d = rows[rows.length - 1].score - rows[rows.length - 2].score;
    if (d === 0) return "unchanged since the last reading";
    return `${d > 0 ? "▲" : "▼"} ${Math.abs(d)} point${Math.abs(d) === 1 ? "" : "s"} `
         + `${d > 0 ? "better" : "worse"} than the last reading`;
}

function indexCard(q) {
    // VIX runs backwards - a rise is fear, not a gain - so it never wears the
    // gain/loss colors. It gets a word instead.
    const isVix = q.symbol === "^VIX";
    const dir = q.change > 0 ? "up" : q.change < 0 ? "down" : "";
    const arrow = q.change > 0 ? "▲ " : q.change < 0 ? "▼ " : "";
    const mood = q.price < 16 ? "calm" : q.price < 22 ? "watchful" : "stressed";
    const el = document.createElement("div");
    el.className = "mh-index";
    el.innerHTML = `
        <div class="mh-index-name"></div>
        <div class="mh-index-price"></div>
        <div class="mh-index-change ${isVix ? "" : dir}"></div>`;
    el.querySelector(".mh-index-name").textContent = q.display || q.name;
    el.querySelector(".mh-index-price").textContent = fmtPrice(q.price);
    el.querySelector(".mh-index-change").textContent = isVix
        ? `${arrow}${signed(q.change_pct)}% · ${mood}`
        : `${arrow}${signed(q.change_pct)}%`;
    if (isVix) el.title = "The fear gauge. Higher means the market expects bigger swings.";
    return el;
}

function pillarRow(p) {
    const el = document.createElement("div");
    el.className = "mh-pillar";
    el.innerHTML = `
        <div class="mh-pillar-head">
            <span class="mh-pillar-label"></span>
            <span class="mh-pillar-value"></span>
        </div>
        <div class="mh-meter"><div class="mh-meter-fill"></div></div>
        <div class="mh-pillar-detail"></div>`;
    el.querySelector(".mh-pillar-label").textContent = p.label;
    el.querySelector(".mh-pillar-value").textContent = `${p.value}/100`;
    el.querySelector(".mh-pillar-detail").textContent = p.detail;
    const fill = el.querySelector(".mh-meter-fill");
    fill.style.width = Math.max(2, p.value) + "%";
    fill.style.background = scoreColor(p.value);
    el.title = p.hint || "";
    return el;
}

function breadthBlock(b) {
    const total = b.total || 1;
    const el = document.createElement("div");
    el.className = "mh-breadth";
    const seg = (n, cls, label) => {
        const pct = n / total * 100;
        return `<div class="mh-seg ${cls}" style="flex:0 0 ${pct}%"
                     title="${n} ${label} (${Math.round(pct)}%)">
                    <span>${pct > 11 ? n : ""}</span>
                </div>`;
    };
    el.innerHTML = `
        <div class="mh-bar">
            ${seg(b.up, "up", "advancing")}
            ${seg(b.flat, "flat", "unchanged")}
            ${seg(b.down, "down", "declining")}
        </div>
        <div class="mh-bar-key">
            <span><i class="mh-key up"></i>${b.up} advancing</span>
            <span><i class="mh-key flat"></i>${b.flat} unchanged</span>
            <span><i class="mh-key down"></i>${b.down} declining</span>
        </div>
        <div class="mh-stats">
            <div class="mh-stat"><b>${b.rated50 ? Math.round(b.above50 / b.rated50 * 100) : "—"}%</b>
                <span>above their 50-day average</span></div>
            <div class="mh-stat"><b>${b.rated200 ? Math.round(b.above200 / b.rated200 * 100) : "—"}%</b>
                <span>above their 200-day average</span></div>
            <div class="mh-stat"><b>${b.near_high}</b><span>near a 52-week high</span></div>
            <div class="mh-stat"><b>${b.near_low}</b><span>near a 52-week low</span></div>
        </div>`;
    return el;
}

function sectorGrid(sectors) {
    const el = document.createElement("div");
    el.className = "mh-sectors";
    sectors.forEach((s) => {
        const tile = document.createElement("div");
        tile.className = "mh-sector";
        tile.style.background = divergingFill(s.avg_pct, 2.5);
        tile.innerHTML = `<span class="mh-sector-name"></span>
                          <span class="mh-sector-pct"></span>
                          <span class="mh-sector-split"></span>`;
        tile.querySelector(".mh-sector-name").textContent = s.sector;
        tile.querySelector(".mh-sector-pct").textContent =
            `${s.avg_pct > 0 ? "▲ " : s.avg_pct < 0 ? "▼ " : ""}${signed(s.avg_pct)}%`;
        tile.querySelector(".mh-sector-split").textContent = `${s.up} up · ${s.down} down`;
        tile.title = `${s.sector}: average ${signed(s.avg_pct)}% today across ${s.count} stocks`;
        el.appendChild(tile);
    });
    return el;
}

function riskBlock(rows) {
    const el = document.createElement("div");
    el.className = "mh-risk";
    rows.forEach((r) => {
        // 'off' assets are the hiding places: up is defensive, down is risk-on.
        const seeking = r.tilt === "on" ? r.change_pct > 0.15 : r.change_pct < -0.15;
        const hiding = r.tilt === "on" ? r.change_pct < -0.15 : r.change_pct > 0.15;
        const tag = seeking ? "risk-seeking" : hiding ? "defensive" : "neutral";
        const chip = document.createElement("div");
        chip.className = "mh-chip " + (seeking ? "on" : hiding ? "off" : "");
        chip.innerHTML = `<span class="mh-chip-name"></span>
                          <span class="mh-chip-pct"></span>
                          <span class="mh-chip-tag"></span>`;
        chip.querySelector(".mh-chip-name").textContent = r.display || r.name;
        chip.querySelector(".mh-chip-pct").textContent = `${signed(r.change_pct)}%`;
        chip.querySelector(".mh-chip-tag").textContent = tag;
        el.appendChild(chip);
    });
    return el;
}

function healthSection(title, note) {
    const wrap = document.createElement("section");
    wrap.className = "mh-section";
    wrap.innerHTML = `<h2 class="mh-h2"></h2>${note ? '<p class="mh-note"></p>' : ""}`;
    wrap.querySelector(".mh-h2").textContent = title;
    if (note) wrap.querySelector(".mh-note").textContent = note;
    return wrap;
}

function renderHealth(body, d) {
    body.innerHTML = "";

    // --- hero: the reading itself
    const hero = document.createElement("section");
    hero.className = "mh-hero";
    hero.innerHTML = `
        <div class="mh-dial">${scoreGauge(d.score)}</div>
        <div class="mh-hero-text">
            <div class="mh-band"></div>
            <p class="mh-verdict"></p>
            <div class="mh-scale">
                ${HEALTH_BANDS.map(([lo, name]) =>
                    `<span class="mh-scale-step${d.score != null && d.score >= lo
                        && d.score < lo + 20 ? " on" : ""}">${lo} ${name}</span>`).join("")}
            </div>
        </div>`;
    hero.querySelector(".mh-band").textContent = d.label;
    hero.querySelector(".mh-verdict").textContent = d.verdict;
    body.appendChild(hero);

    // --- health over time
    const trend = healthSection("Health over time",
        "Recorded on this PC once a day, the first time you open Markets.");
    const trendWrap = document.createElement("div");
    trendWrap.className = "mh-trend chart-wrap";
    trend.appendChild(trendWrap);
    const delta = document.createElement("div");
    delta.className = "mh-delta";
    delta.textContent = trendDelta(d.history);
    trend.appendChild(delta);
    body.appendChild(trend);

    // --- indices
    const idx = healthSection("The indices");
    const strip = document.createElement("div");
    strip.className = "mh-indices";
    (d.indices || []).forEach((q) => strip.appendChild(indexCard(q)));
    idx.appendChild(strip);
    body.appendChild(idx);

    // --- pillars
    const pil = healthSection("What's driving the reading",
        "Five measures, each scored 0-100 and weighted into the number above. "
        + "Breadth and trend carry the most weight: a market can rise on a few "
        + "giants while most of it falls.");
    (d.pillars || []).forEach((p) => pil.appendChild(pillarRow(p)));
    body.appendChild(pil);

    // --- breadth
    if (d.breadth && d.breadth.total) {
        const br = healthSection("Breadth · who's actually moving",
            `Across the ${d.breadth.total} tracked large caps.`);
        br.appendChild(breadthBlock(d.breadth));
        body.appendChild(br);
    }

    // --- sectors
    if ((d.sectors || []).length) {
        const sec = healthSection("Sectors today", "Average move per sector, best to worst.");
        sec.appendChild(sectorGrid(d.sectors));
        body.appendChild(sec);
    }

    // --- risk appetite
    if ((d.risk || []).length) {
        const risk = healthSection("Where the money is sitting",
            "Credit, Treasuries and gold. Bid up together, they say caution "
            + "louder than any index does.");
        risk.appendChild(riskBlock(d.risk));
        body.appendChild(risk);
    }

    // --- leaders / laggards
    const movers = healthSection("Today's leaders and laggards",
        "The best and worst of the tracked large caps today. Click any row for its chart.");
    const cols = document.createElement("div");
    cols.className = "mh-cols";
    [["Leaders", "gain", d.leaders], ["Laggards", "loss", d.laggards]].forEach(([label, cls, rows]) => {
        const col = document.createElement("div");
        const h = document.createElement("div");
        h.className = `bs-section-title ${cls}`;
        h.textContent = label;
        col.appendChild(h);
        (rows || []).forEach((q) => col.appendChild(buildQuoteRow(q, "1D")));
        cols.appendChild(col);
    });
    movers.appendChild(cols);
    body.appendChild(movers);

    // sized against the laid-out width, so this runs after everything is in
    renderTrend(trendWrap, d.history);
}

async function loadHealth(body, refresh) {
    body.innerHTML = '<p class="ax-none">Reading the market…</p>';
    const seq = marketSeq;
    const d = await window.pywebview.api.get_market_health(refresh === true);
    if (seq !== marketSeq) return;   // tab changed while fetching
    if (d.error || d.score == null) {
        body.innerHTML = '<p class="ax-none">Couldn\'t read the market right now. Try Refresh.</p>';
        return;
    }
    renderHealth(body, d);
}
