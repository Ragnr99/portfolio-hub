// Daybreak market map: the whole tracked market as one square, split into
// sector blocks, split again into one tile per company. Tile area is the
// company's share of the tracked market cap; tile color is how it moved over
// the chosen range. The point is to see market health in one look - a green
// wall, a red wall, or a market pulling in two directions at once.
//
// Same color rule as health.js: one diverging pair, the card surface as the
// neutral midpoint, and no cell means anything by color alone - every tile big
// enough to hold text is labelled, every tile at all has a hover readout, and
// the legend prints its own numbers.

let mapRows = [];        // last payload, kept so a resize can re-lay it out
let mapTotalCap = 0;
let mapUnsized = 0;

// How big a move counts as "full colour", per range. A 2% day is a big day; a
// 2% year is nothing, so the scale has to move with the window.
const MAP_FULL_SCALE = { "1D": 3, "1W": 6, "1M": 12, "1Y": 40 };

function mapFill(pct, full) {
    const t = Math.min(1, Math.abs(pct) / full);
    if (t < 0.03) return "var(--map-flat)";
    const hue = pct > 0 ? "var(--map-gain)" : "var(--map-loss)";
    // capped at 70%: past that, --ink stops clearing 4.5:1 on the tile
    return `color-mix(in srgb, ${hue} ${Math.round(8 + t * 62)}%, var(--card-bg))`;
}

// Squarified treemap (Bruls, Huizing & van Wijk, 2000). Laying rows along the
// short side keeps tiles near-square, which is the whole reason the small ones
// stay readable instead of becoming slivers.
function squarify(items, x, y, w, h) {
    const out = [];
    const queue = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
    let total = queue.reduce((s, i) => s + i.value, 0);
    let i = 0;

    while (i < queue.length && w > 0.5 && h > 0.5 && total > 0) {
        const short = Math.min(w, h);
        const scale = (w * h) / total;

        // grow the row while it keeps getting squarer, stop when it worsens
        let row = [], rowArea = 0, best = Infinity;
        while (i + row.length < queue.length) {
            const area = queue[i + row.length].value * scale;
            const nextArea = rowArea + area;
            const areas = row.map((r) => r.value * scale).concat(area);
            const worst = Math.max(
                (short * short * Math.max(...areas)) / (nextArea * nextArea),
                (nextArea * nextArea) / (short * short * Math.min(...areas)));
            if (row.length && worst > best) break;
            row.push(queue[i + row.length]);
            rowArea = nextArea;
            best = worst;
        }

        const thickness = rowArea / short;
        let off = 0;
        row.forEach((r) => {
            const extent = (r.value * scale) / thickness;
            if (w <= h) out.push({ item: r, x: x + off, y, w: extent, h: thickness });
            else out.push({ item: r, x, y: y + off, w: thickness, h: extent });
            off += extent;
        });
        if (w <= h) { y += thickness; h -= thickness; }
        else { x += thickness; w -= thickness; }
        total -= row.reduce((s, r) => s + r.value, 0);
        i += row.length;
    }
    return out;
}

function fmtCap(cap) {
    if (!cap) return "";
    if (cap >= 1e12) return "$" + (cap / 1e12).toFixed(2) + "T";
    if (cap >= 1e9) return "$" + (cap / 1e9).toFixed(0) + "B";
    return "$" + (cap / 1e6).toFixed(0) + "M";
}

function mapTooltip(host) {
    let tip = host.querySelector(".map-tip");
    if (!tip) {
        tip = document.createElement("div");
        tip.className = "chart-tooltip map-tip";
        tip.style.display = "none";
        host.appendChild(tip);
    }
    return tip;
}

function renderMap(host, rows, range) {
    const sized = rows.filter((r) => r.market_cap);
    host.innerHTML = "";
    if (!sized.length) {
        host.innerHTML = '<p class="ax-none">No market-cap data available right now, '
            + 'so there\'s nothing to size the map by. Try Refresh.</p>';
        return;
    }

    const W = Math.max(320, host.clientWidth || 700);
    const H = Math.round(Math.min(620, Math.max(380, W * 0.62)));
    const full = MAP_FULL_SCALE[range] || 3;
    const HEAD = 17;   // sector caption strip

    // sector blocks first, then the companies inside each one
    const bySector = {};
    sized.forEach((r) => (bySector[r.sector] = bySector[r.sector] || []).push(r));
    const sectorBlocks = Object.entries(bySector).map(([sector, members]) => ({
        sector,
        members,
        value: members.reduce((s, m) => s + m.market_cap, 0),
    }));

    const board = document.createElement("div");
    board.className = "map-board";
    board.style.height = H + "px";
    const tip = mapTooltip(host);

    squarify(sectorBlocks, 0, 0, W, H).forEach((cell) => {
        const block = document.createElement("div");
        block.className = "map-sector";
        block.style.cssText = `left:${cell.x}px;top:${cell.y}px;width:${cell.w}px;height:${cell.h}px`;

        const caption = document.createElement("div");
        caption.className = "map-sector-name";
        const avg = cell.item.members.reduce((s, m) => s + m.change_pct, 0) / cell.item.members.length;
        caption.textContent = cell.w > 108
            ? `${cell.item.sector}  ${avg >= 0 ? "+" : ""}${avg.toFixed(2)}%`
            : cell.item.sector;
        block.appendChild(caption);

        const inner = cell.item.members.map((m) => ({ ...m, value: m.market_cap }));
        squarify(inner, 0, 0, cell.w, Math.max(1, cell.h - HEAD)).forEach((t) => {
            const q = t.item;
            const el = document.createElement("div");
            el.className = "map-tile";
            el.style.cssText = `left:${t.x}px;top:${t.y + HEAD}px;width:${t.w}px;height:${t.h}px;`
                             + `background:${mapFill(q.change_pct, full)}`;
            // label only where it fits; everything else is covered by the hover
            if (t.w > 44 && t.h > 32) {
                el.innerHTML = '<span class="map-sym"></span><span class="map-pct"></span>';
                el.querySelector(".map-sym").textContent = q.symbol;
                el.querySelector(".map-pct").textContent =
                    `${q.change_pct >= 0 ? "+" : ""}${q.change_pct.toFixed(2)}%`;
            } else if (t.w > 30 && t.h > 15) {
                el.innerHTML = '<span class="map-sym sm"></span>';
                el.querySelector(".map-sym").textContent = q.symbol;
            }
            el.addEventListener("mousemove", (e) => {
                const hr = host.getBoundingClientRect();
                tip.textContent = `${q.symbol} · ${q.name} · `
                    + `${q.change_pct >= 0 ? "+" : ""}${q.change_pct.toFixed(2)}%`
                    + ` · ${fmtCap(q.market_cap)}`
                    + (q.weight_pct ? ` · ${q.weight_pct}% of tracked market` : "");
                tip.style.display = "";
                const tw = tip.offsetWidth || 220;
                tip.style.left = Math.max(0, Math.min(hr.width - tw, e.clientX - hr.left - tw / 2)) + "px";
                tip.style.top = Math.max(0, e.clientY - hr.top - 34) + "px";
            });
            el.addEventListener("mouseleave", () => { tip.style.display = "none"; });
            el.addEventListener("click", () => pinSymbol(q.symbol));
            block.appendChild(el);
        });
        board.appendChild(block);
    });

    host.appendChild(board);

    // legend: prints its own numbers, so the ramp never has to be guessed
    const legend = document.createElement("div");
    legend.className = "map-legend";
    const steps = [-full, -full / 2, -full / 8, 0, full / 8, full / 2, full];
    legend.innerHTML = `<span class="map-legend-end">−${full}%</span>`
        + steps.map((s) => `<i style="background:${mapFill(s, full)}"></i>`).join("")
        + `<span class="map-legend-end">+${full}%</span>`
        + `<span class="map-legend-note">tile size = share of tracked market cap</span>`;
    host.appendChild(legend);
}

function mapSummary(rows) {
    const sized = rows.filter((r) => r.market_cap);
    const up = sized.filter((r) => r.change_pct > 0.05);
    const capUp = up.reduce((s, r) => s + r.market_cap, 0);
    const totalCap = sized.reduce((s, r) => s + r.market_cap, 0) || 1;
    const share = Math.round(capUp / totalCap * 100);
    let line = `${share}% of the tracked market by value is green`;
    // the interesting split: most companies one way, most of the money the other
    const countShare = Math.round(up.length / sized.length * 100);
    if (Math.abs(share - countShare) >= 15) {
        line += `, but only ${countShare}% of the companies are — the money and `
              + "the crowd disagree today";
    } else {
        line += ` (${countShare}% of the companies)`;
    }
    return line + ".";
}

async function loadMap(body, refresh) {
    body.innerHTML = '<p class="ax-none">Building the map…</p>';
    const seq = marketSeq;
    const d = await window.pywebview.api.get_all_stocks(moverRange, refresh === true);
    if (seq !== marketSeq) return;
    if (d.error) {
        body.innerHTML = '<p class="ax-none">Couldn\'t load the map right now. Try Refresh.</p>';
        return;
    }
    mapRows = d.stocks || [];
    mapTotalCap = d.total_cap || 0;
    mapUnsized = mapRows.filter((r) => !r.market_cap).length;

    body.innerHTML = "";
    const head = document.createElement("div");
    head.className = "map-head";
    head.innerHTML = `<h2 class="mh-h2"></h2><p class="mh-note"></p>`;
    head.querySelector(".mh-h2").textContent =
        `The market by size · ${RANGE_SUFFIX[moverRange] || "today"}`;
    head.querySelector(".mh-note").textContent =
        `${mapSummary(mapRows)} ${fmtCap(mapTotalCap)} across `
        + `${mapRows.length - mapUnsized} companies, grouped by sector.`
        + (mapUnsized ? ` ${mapUnsized} more have no size available today and are left out.` : "");
    body.appendChild(head);

    const host = document.createElement("div");
    host.className = "map-host";
    body.appendChild(host);
    renderMap(host, mapRows, moverRange);

    // re-lay out on resize; the layout is pixel-based, not CSS-driven
    if (!loadMap._resize) {
        loadMap._resize = debounce(() => {
            const h = document.querySelector(".map-host");
            if (h && marketTab === "map" && mapRows.length) renderMap(h, mapRows, moverRange);
        }, 180);
        window.addEventListener("resize", loadMap._resize);
    }
}
