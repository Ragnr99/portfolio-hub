// Daybreak insights: hot stories, blindspots, read-across, story sides, media diet.

async function openStorySides(link) {
    show("story-view");
    $("story-body").innerHTML = '<p class="ax-none">Gathering coverage…</p>';
    const st = await window.pywebview.api.get_story_sides(link);
    const body = $("story-body");
    body.innerHTML = "";
    if (!st || (!st.left.length && !st.center.length && !st.right.length)) {
        body.innerHTML = '<p class="ax-none">Only one source is covering this story so far.</p>';
        return;
    }
    body.appendChild(axCard(st));
}

async function openAcross() {
    show("across-view");
    $("across-body").innerHTML = '<p class="ax-none">Finding cross-spectrum stories…</p>';
    const d = await window.pywebview.api.get_read_across();
    const body = $("across-body");
    body.innerHTML = "";
    if (!d.stories.length) {
        body.innerHTML = '<p class="ax-none">No multi-sided stories detected right now. Check back on a busier news day.</p>';
        return;
    }
    d.stories.forEach((st) => body.appendChild(axCard(st)));
}

function axCard(st) {
    const card = document.createElement("div");
    card.className = "ax-card";
    const h = document.createElement("div");
    h.className = "ax-headline";
    h.textContent = st.headline;
    card.appendChild(h);
    const cols = document.createElement("div");
    cols.className = "ax-cols";
    cols.appendChild(axCol("Left", "left", st.left));
    cols.appendChild(axCol("Center", "center", st.center));
    cols.appendChild(axCol("Right", "right", st.right));
    card.appendChild(cols);
    return card;
}

function axCol(label, side, items) {
    const col = document.createElement("div");
    col.className = `ax-col ${side}`;
    const head = document.createElement("div");
    head.className = "ax-col-head";
    head.innerHTML = `<span class="bias-dot" style="background:var(--bias-${side})"></span>${label}`;
    col.appendChild(head);

    if (!items.length) {
        const none = document.createElement("div");
        none.className = "ax-none";
        none.textContent = "not covering this";
        col.appendChild(none);
        return col;
    }
    items.slice(0, 6).forEach((a) => {
        const chip = document.createElement("div");
        chip.className = "ax-chip";
        chip.style.setProperty("--row-bias", `var(--bias-${a.bias || "unknown"})`);
        chip.innerHTML = `<span class="ax-src"></span><span class="ax-chip-title"></span>`;
        chip.querySelector(".ax-src").textContent = a.source;
        chip.querySelector(".ax-chip-title").textContent = a.title;
        chip.onclick = () => { readerReturn = document.querySelector(".view.active").id; openArticle(a); };
        col.appendChild(chip);
    });
    if (items.length > 6) {
        const more = document.createElement("div");
        more.className = "ax-none";
        more.textContent = `+${items.length - 6} more`;
        col.appendChild(more);
    }
    return col;
}

async function openHot() {
    show("hot-view");
    $("hot-progress").textContent = "";
    $("hot-body").innerHTML = '<p class="bs-empty">Finding the big stories…</p>';
    const d = await window.pywebview.api.get_hot();
    const body = $("hot-body");
    body.innerHTML = "";

    if (d.total_hot) {
        $("hot-progress").textContent =
            `You've read ${d.read_count} of ${d.total_hot} big stories right now.`;
    }
    if (!d.stories.length) {
        body.innerHTML = d.total_hot
            ? '<p class="ax-none">All caught up — you\'ve read every big story being covered right now. 🎉</p>'
            : '<p class="ax-none">No heavily-covered stories detected right now. Check back on a busier news day.</p>';
        return;
    }

    d.stories.forEach((s) => {
        const card = document.createElement("div");
        card.className = "bs-card hot-card";
        card.innerHTML = `
            <div class="bs-headline"></div>
            <div class="bs-coverage">
                <span class="hot-rank"></span>
                <span class="bs-count"><span class="bias-dot" style="background:var(--bias-left)"></span>${s.left} left</span>
                <span class="bs-count"><span class="bias-dot" style="background:var(--bias-center)"></span>${s.center} center</span>
                <span class="bs-count"><span class="bias-dot" style="background:var(--bias-right)"></span>${s.right} right</span>
                <span class="cov-see">all sides →</span>
            </div>
            <div class="bs-sources"></div>`;
        card.querySelector(".bs-headline").textContent = s.headline;
        card.querySelector(".hot-rank").textContent = `${s.total} sources`;
        card.querySelector(".bs-sources").textContent = "Covered by: " + s.sources.join(", ");
        if (s.resurfaced) {
            const badge = document.createElement("div");
            badge.className = "hot-resurfaced";
            const n = s.new_sources.length;
            badge.textContent = `↻ Back in the news — ${n} new source${n === 1 ? "" : "s"} since you read it: `
                + s.new_sources.join(", ");
            card.insertBefore(badge, card.querySelector(".bs-coverage"));
        }
        card.querySelector(".cov-see").onclick = (e) => { e.stopPropagation(); openStorySides(s.rep.link); };
        card.onclick = () => { readerReturn = "hot-view"; openArticle(s.rep); };
        body.appendChild(card);
    });
}

async function openBlindspots() {
    show("blindspot-view");
    $("blindspot-body").innerHTML = '<p class="bs-empty">Finding blindspots…</p>';
    const d = await window.pywebview.api.get_blindspots();
    const body = $("blindspot-body");
    body.innerHTML = "";
    body.appendChild(bsSection("Missed by the right", "right", d.missed_by_right));
    body.appendChild(bsSection("Missed by the left", "left", d.missed_by_left));
}

function bsSection(title, side, items) {
    const wrap = document.createElement("div");
    const h = document.createElement("div");
    h.className = `bs-section-title ${side}`;
    h.innerHTML = `<span class="bias-dot" style="background:var(--bias-${side})"></span>${title} (${items.length})`;
    wrap.appendChild(h);

    if (!items.length) {
        const e = document.createElement("div");
        e.className = "bs-empty";
        e.textContent = "No clear blindspots on this side right now.";
        wrap.appendChild(e);
        return wrap;
    }

    items.forEach((b) => {
        const card = document.createElement("div");
        card.className = "bs-card";
        card.innerHTML = `
            <div class="bs-headline"></div>
            <div class="bs-coverage">
                <span class="bs-count"><span class="bias-dot" style="background:var(--bias-left)"></span>${b.left} left</span>
                <span class="bs-count"><span class="bias-dot" style="background:var(--bias-center)"></span>${b.center} center</span>
                <span class="bs-count"><span class="bias-dot" style="background:var(--bias-right)"></span>${b.right} right</span>
            </div>
            <div class="bs-sources"></div>`;
        card.querySelector(".bs-headline").textContent = b.headline;
        card.querySelector(".bs-sources").textContent = "Covered by: " + b.sources.join(", ");
        card.onclick = () => {
            readerReturn = "blindspot-view";
            openArticle({ title: b.headline, source: b.source, bias: b.bias,
                bias_label: b.bias_label, day: b.day, time: b.time, link: b.link });
        };
        wrap.appendChild(card);
    });
    return wrap;
}

// ---------- media diet ----------

const LEAN_LABELS = {
    left: "Left", "lean-left": "Lean Left", center: "Center",
    "lean-right": "Lean Right", right: "Right",
};

async function openDiet() {
    show("diet-view");
    ["diet-score", "diet-activity", "diet-suggest"].forEach((id) => { $(id).innerHTML = ""; });
    const d = await window.pywebview.api.get_diet();
    const total = d.total;

    if (total) {
        const trendTxt = {
            up: "↑ more balanced than last week",
            down: "↓ less balanced than last week",
            steady: "→ about the same as last week",
            new: "your first week tracked",
        }[d.trend] || "";
        $("diet-score").innerHTML =
            `<span class="diet-score-num">${d.score}</span>`
          + `<span class="diet-score-grade">${d.grade}</span>`
          + `<span class="diet-score-trend"><span class="diet-score-label">Balance score</span><br>${trendTxt}</span>`;
    }

    const segs = BIASES.map((b) => {
        const pct = total ? (d.counts[b] / total * 100) : 0;
        return `<div class="balance-seg" style="width:${pct}%;background:var(--bias-${b})"></div>`;
    }).join("");
    $("diet-meter").innerHTML = `<div class="balance-track">${segs}</div>`;

    $("diet-headline").textContent = total
        ? `${d.left_share}% left · ${d.center_share}% center · ${d.right_share}% right`
        : "No reading tracked yet";

    if (total) {
        let stat = `${total} article${total === 1 ? "" : "s"} read · ${d.streak}-day streak`;
        if (d.top_sources && d.top_sources.length) {
            stat += `  ·  most-read: ${d.top_sources.map((s) => s[0]).join(", ")}`;
        }
        $("diet-stats").textContent = stat;
    } else {
        $("diet-stats").textContent = "";
    }

    if (total) {
        const maxDay = Math.max(1, ...d.daily.map((x) => x.count));
        $("diet-activity").innerHTML = d.daily.map((x) => {
            const h = x.count ? Math.round(x.count / maxDay * 100) : 0;
            return `<div class="diet-day" title="${x.count} read">
                <div class="diet-day-bar${x.count ? "" : " empty"}" style="height:${h}%"></div>
                <div class="diet-day-label">${x.label}</div>
            </div>`;
        }).join("");
    }

    const maxCount = Math.max(1, ...BIASES.map((b) => d.counts[b]));
    $("diet-breakdown").innerHTML = BIASES.map((b) => {
        const c = d.counts[b];
        const w = c / maxCount * 100;
        return `<div class="diet-row">
            <span class="diet-row-label"><span class="bias-dot" style="background:var(--bias-${b})"></span>${LEAN_LABELS[b]}</span>
            <span class="diet-row-bar"><span class="diet-row-fill" style="width:${w}%;background:var(--bias-${b})"></span></span>
            <span class="diet-row-count">${c}</span>
        </div>`;
    }).join("");

    $("diet-nudge").textContent = d.nudge;

    const sug = d.suggestions;
    if (sug && sug.articles && sug.articles.length) {
        const sideLabel = { left: "the left", center: "the center", right: "the right" }[sug.side] || "the other side";
        const head = document.createElement("div");
        head.className = "diet-suggest-head";
        head.textContent = `Widen your view · you read the least from ${sideLabel}`;
        $("diet-suggest").appendChild(head);
        sug.articles.forEach((a) => {
            const card = document.createElement("div");
            card.className = "suggest-card";
            card.style.setProperty("--row-bias", `var(--bias-${a.bias})`);
            card.innerHTML = `<span class="suggest-src"></span><span class="suggest-title"></span>`;
            card.querySelector(".suggest-src").textContent = `${a.source} · ${a.bias_label}`;
            card.querySelector(".suggest-title").textContent = a.title;
            card.onclick = () => { readerReturn = "diet-view"; openArticle(a); };
            $("diet-suggest").appendChild(card);
        });
    }
}
